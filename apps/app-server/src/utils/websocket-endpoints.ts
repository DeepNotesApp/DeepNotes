/* eslint-disable @typescript-eslint/no-explicit-any -- generic over every type: `unknown` would reject callers */
import type { LockSignal } from '@stdlib/locks';
import { checkLockSignals, runHoldingLocks } from '@stdlib/locks';
import { mainLogger, Resolvable } from '@stdlib/misc';
import { pack, unpack } from 'msgpackr';
import type { Context, RequestLike, Services } from 'src/trpc/build-context';
import { authHelper } from 'src/trpc/helpers';
import { isPublicError, publicErrorMessage } from 'src/utils/errors';
import type { z, ZodTypeAny } from 'zod';

const moduleLogger = mainLogger.sub('Websocket endpoints');

// Who makes the context depends on where the server runs: the Node server uses
// its shared connections, a Worker makes them per connection. Kept out of this
// file so that a Worker doesn't have to bundle the Node ones.
let createContext: (input: { req: WebsocketRequest }) => Context = () => {
  throw new Error('Call setWebsocketContextFactory first.');
};

export function setWebsocketContextFactory(factory: typeof createContext) {
  createContext = factory;
}

/** What the endpoints use of a `ws` socket (the Worker's socket has the same). */
export interface SocketLike {
  OPEN: number;
  readyState: number;
  on(event: 'message', listener: (message: Buffer) => unknown): void;
  /** Also for a connection that was lost */
  on(event: 'close', listener: () => unknown): void;
  send(data: Uint8Array, callback?: (error?: Error) => void): void;
  close(): void;
  terminate(): void;
}

/** The upgrade request, with the services its exchange runs on. */
export interface WebsocketRequest extends RequestLike {
  services: Services;
}

// The bare socket; closing it ends the exchange
interface SocketStream {
  socket: SocketLike;
  end: () => void;
}

function sendErrorAndDisconnect(connection: SocketStream, error: string) {
  if (connection.socket.readyState !== connection.socket.OPEN) {
    return;
  }

  try {
    connection.socket.send(
      pack({
        success: false,

        error: error,
      }),
    );

    connection.end();
  } catch (error) {
    moduleLogger.error('Error while disconnecting websocket: %o', error);
  }
}

/**
 * For connections that failed to start, which may be anyone's: closing them
 * politely would keep receiving whatever the other side sends.
 */
function rejectConnection(connection: SocketStream, error: string) {
  connection.socket.send(pack({ success: false, error }), () =>
    connection.socket.terminate(),
  );
}

function createWebsocketMessageHandler(input: {
  connection: SocketStream;
  ctx: AuthContext;
  /** Takes the exchange's locks, and gives back what its steps share */
  acquireLocks: (input: unknown) => Promise<unknown>;
  steps: AnyStep[];
}) {
  let step = 1;
  let state: unknown;

  // finishPromise is resolved after the last response is sent
  // it can be rejected at any time to abort the request

  const finishPromise = new Resolvable();

  // Set as soon as the request ends, so that later messages are ignored
  let finished = false;

  function abort(reason: string) {
    finished = true;
    finishPromise.reject(reason);
  }

  finishPromise.catch((reason) =>
    sendErrorAndDisconnect(input.connection, reason),
  );

  const timeout = setTimeout(() => {
    abort('Websocket endpoint request timed out.');
  }, 30000);

  finishPromise.settle(() => {
    clearTimeout(timeout);
  });

  const lockSignals: LockSignal[] = [];

  async function handleStep(message: Buffer) {
    if (finished) {
      return;
    }

    try {
      moduleLogger.info('Received message %d', step);

      const current = input.steps[step - 1];
      const input_ = current.schema.parse(unpack(message));

      if (step === 1) {
        state = await input.acquireLocks(input_);
      }

      checkLockSignals(lockSignals);

      // The socket calls this, not the lock holder: say which locks it works
      // under, so that its transactions only commit while they are held
      const output = await runHoldingLocks(
        lockSignals,
        async () => await current.run({ ctx: input.ctx, input: input_, state }),
      );

      moduleLogger.info('Sending message %d', step);

      input.connection.socket.send(
        pack({
          success: true,

          output,
        }),
      );

      if (step === input.steps.length) {
        finished = true;
        input.connection.end();
        finishPromise.resolve();

        moduleLogger.info('Finished websocket request');
      }

      step++;
    } catch (error) {
      if (!isPublicError(error)) {
        moduleLogger.error('Websocket step failed: %o', error);
      }

      abort(publicErrorMessage(error));
    }
  }

  let previousStep = Promise.resolve();

  return {
    finishPromise,
    lockSignals,

    // The other side left: end the exchange, so that its locks do not stay
    // taken until the timeout. A step that is running finishes first, under them
    disconnect() {
      previousStep = previousStep.then(() => {
        if (!finished) {
          abort('Websocket connection closed.');
        }
      });
    },

    // One message at a time: each one is only valid after the previous step
    handle(message: Buffer) {
      previousStep = previousStep.then(() => handleStep(message));

      return previousStep;
    },
  };
}

type AuthContext = Exclude<Awaited<ReturnType<typeof authHelper>>, false>;

/** What a step is called with */
export interface StepOpts<Schema extends ZodTypeAny, State> {
  ctx: AuthContext;
  input: z.output<Schema>;
  /** What the exchange's steps share, made when its locks were taken */
  state: State;
}

/** What a browser sends for a step, and what it gets back */
export type StepInput<Schema extends ZodTypeAny> = z.input<Schema>;
export type StepOutput<Run extends (...args: any[]) => unknown> = Awaited<
  ReturnType<Run>
>;

interface AnyStep {
  schema: ZodTypeAny;
  run(opts: StepOpts<any, any>): Promise<unknown>;
}

/** One message of an exchange: what it must look like, and what it does */
export function defineStep<Schema extends ZodTypeAny, State>(
  schema: Schema,
  run: (opts: StepOpts<Schema, State>) => Promise<unknown>,
): AnyStep {
  return { schema, run };
}

export type WebsocketHandler = (
  socket: SocketLike,
  req: WebsocketRequest,
) => void | Promise<void>;

/** The multi-step endpoints by path: the Worker answers their upgrades */
export type WebsocketRoutes = Map<string, WebsocketHandler>;

export function createWebsocketEndpoint<Input, State>(input: {
  routes: WebsocketRoutes;
  url: string;
  lockCommunication: (input: {
    ctx: AuthContext;
    input: Input;

    /** Runs the exchange while the locks are held */
    communicate(state: State, signals: LockSignal[]): Promise<void>;
  }) => Promise<void>;
  steps: AnyStep[];
}) {
  input.routes.set(input.url, async (socket, req) => {
    const connection: SocketStream = { socket, end: () => socket.close() };

    const ctxReadyPromise = new Resolvable();

    // Rejected when the connection fails to start, which has to be handled even
    // if no message is waiting for it: Node.js would otherwise stop the process
    void ctxReadyPromise.catch(() => {});

    try {
      moduleLogger.info(`Starting websocket request: ${input.url}`);

      connection.socket.on('message', async (message: Buffer) => {
        try {
          await ctxReadyPromise;

          await messageHandler.handle(message);
        } catch (error) {
          // One bad message must not end the connection
          moduleLogger.error('Failed to handle a websocket message: %o', error);
        }
      });

      // Heard from the start: it may close before the exchange is set up
      const closed = new Resolvable();

      connection.socket.on('close', () => closed.resolve());

      const ctx = await authHelper({ ctx: createContext({ req }) });

      if (!ctx) {
        rejectConnection(connection, 'Unauthorized.');

        return;
      }

      const messageHandler = createWebsocketMessageHandler({
        connection,
        ctx,
        acquireLocks: (input_) => {
          const lockAcquisitionPromise = new Resolvable<unknown>();

          void input
            .lockCommunication({
              ctx,
              input: input_ as Input,

              async communicate(state: State, signals: LockSignal[]) {
                messageHandler.lockSignals.push(...signals);

                // Locks acquired and signals added to the list
                // Now we can start communication
                lockAcquisitionPromise.resolve(state);

                await messageHandler.finishPromise;
              },
            })
            .catch((reason) => {
              moduleLogger.error(reason);

              lockAcquisitionPromise.reject(reason);

              sendErrorAndDisconnect(connection, publicErrorMessage(reason));
            });

          return lockAcquisitionPromise;
        },
        steps: input.steps,
      });

      void closed.then(() => messageHandler.disconnect());

      ctxReadyPromise.resolve();
    } catch (error) {
      const { code, message } = (error ?? {}) as {
        code?: unknown;
        message?: unknown;
      };

      // Anyone can connect without signing in, so that isn't a server error
      if (code === 'UNAUTHORIZED') {
        moduleLogger.info(`Refused websocket request: ${message}`);
      } else {
        moduleLogger.error(error);
      }

      rejectConnection(connection, publicErrorMessage(error));

      ctxReadyPromise.reject(error);
    }
  });
}
