import { mainLogger, Resolvable } from '@stdlib/misc';
import { checkRedlockSignalAborted } from '@stdlib/redlock';
import type { AnyProcedure } from '@trpc/server';
import { pack, unpack } from 'msgpackr';
import type { RedlockAbortSignal } from 'redlock';
import type { Context } from 'src/trpc/build-context';
import { authHelper } from 'src/trpc/helpers';
import type { WebSocket } from 'ws';

const moduleLogger = mainLogger.sub('Websocket endpoints');

// Who makes the context depends on where the server runs: the Node server uses
// its shared connections, a Worker makes them per connection. Kept out of this
// file so that a Worker doesn't have to bundle the Node ones.
let createContext: (input: { req: any; res: any }) => Context = () => {
  throw new Error('Call setWebsocketContextFactory first.');
};

export function setWebsocketContextFactory(factory: typeof createContext) {
  createContext = factory;
}

// The bare socket; closing it ends the exchange
interface SocketStream {
  socket: WebSocket;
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
  ctx: any;
  acquireLocks: (input: any) => any;
  procedures: [AnyProcedure, (...args: any) => any][];
}) {
  let step = 1;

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

  const redlockSignals: RedlockAbortSignal[] = [];

  async function handleStep(message: Buffer) {
    if (finished) {
      return;
    }

    try {
      moduleLogger.info('Received message %d', step);

      const input_ = (
        input.procedures[step - 1][0]._def.inputs[0] as any
      ).parse(unpack(message));

      if (step === 1) {
        await input.acquireLocks(input_);
      }

      const output = await input.procedures[step - 1][1]({
        ctx: input.ctx,
        input: input_,
      });

      checkRedlockSignalAborted(redlockSignals);

      moduleLogger.info('Sending message %d', step);

      input.connection.socket.send(
        pack({
          success: true,

          output,
        }),
      );

      if (step === input.procedures.length) {
        finished = true;
        input.connection.end();
        finishPromise.resolve();

        moduleLogger.info('Finished websocket request');
      }

      step++;
    } catch (error: any) {
      abort(String(error?.message ?? error));
    }
  }

  let previousStep = Promise.resolve();

  return {
    finishPromise,
    redlockSignals,

    // One message at a time: each one is only valid after the previous step
    handle(message: Buffer) {
      previousStep = previousStep.then(() => handleStep(message));

      return previousStep;
    },
  };
}

/**
 * Where a multi-step endpoint registers itself: `get(url, options, handler)`,
 * the shape of a Fastify WebSocket route, from when a Node server ran them.
 * The app Worker collects the handlers and answers the upgrade requests with
 * them.
 */
export interface WebsocketRoutes {
  get(
    url: string,
    options: { websocket: true },
    handler: (socket: WebSocket, req: any) => void | Promise<void>,
  ): unknown;
}

export function createWebsocketEndpoint<Input>(input: {
  routes: WebsocketRoutes;
  url: string;
  lockCommunication: (input: {
    ctx: Exclude<Awaited<ReturnType<typeof authHelper>>, false>;
    input: Input;

    performCommunication(signals: RedlockAbortSignal[]): Promise<void>;
  }) => Promise<void>;
  procedures: [AnyProcedure, (...args: any) => any][];
}) {
  input.routes.get(input.url, { websocket: true }, async (socket, req) => {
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

      const originalCtx = createContext({ req, res: null as any });

      const ctx = await authHelper({ ctx: originalCtx } as any);

      if (!ctx) {
        rejectConnection(connection, 'Unauthorized.');

        return;
      }

      const messageHandler = createWebsocketMessageHandler({
        connection,
        ctx,
        acquireLocks: (input_) => {
          const lockAcquisitionPromise = new Resolvable();

          void input
            .lockCommunication({
              ctx: ctx as any,
              input: input_,

              async performCommunication(signals: RedlockAbortSignal[]) {
                messageHandler.redlockSignals.push(...signals);

                // Locks acquired and signals added to the list
                // Now we can start communication
                lockAcquisitionPromise.resolve();

                await messageHandler.finishPromise;
              },
            })
            .catch((reason) => {
              moduleLogger.error(reason);

              lockAcquisitionPromise.reject(reason);

              sendErrorAndDisconnect(connection, reason);
            });

          return lockAcquisitionPromise;
        },
        procedures: input.procedures,
      });

      ctxReadyPromise.resolve();
    } catch (error: any) {
      // Anyone can connect without signing in, so that isn't a server error
      if (error?.code === 'UNAUTHORIZED') {
        moduleLogger.info(`Refused websocket request: ${error.message}`);
      } else {
        moduleLogger.error(error);
      }

      rejectConnection(connection, String(error));

      ctxReadyPromise.reject(error);
    }
  });
}
