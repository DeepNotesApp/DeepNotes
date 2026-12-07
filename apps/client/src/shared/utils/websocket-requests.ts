import { Resolvable } from '@stdlib/misc';
import { pack, unpack } from 'msgpackr';
import { mainLogger } from 'src/shared/utils/logger';

const moduleLogger = mainLogger.sub('Websocket endpoints');

function createWebsocketMessageHandler(input: {
  socket: WebSocket;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic over every type: `unknown` would reject callers
  steps: ((...args: any[]) => any)[];
  promise: Resolvable;
}) {
  let step = 1;

  return async (message: Uint8Array) => {
    try {
      moduleLogger.info('Received message %d', step);

      const response: {
        success: boolean;
        output: unknown;
        error?: string;
      } = unpack(message);

      if (!response.success) {
        input.socket.close();
        input.promise.reject(new Error(response.error));
        return;
      }

      const request = await input.steps[step - 1](response.output);

      if (step === input.steps.length) {
        input.socket.close();
        input.promise.resolve();

        moduleLogger.info('Finished websocket request');

        return;
      }

      moduleLogger.info('Sending message %d', step);

      input.socket.send(pack(request));

      step++;
    } catch (error) {
      input.socket.close();
      input.promise.reject(error);
    }
  };
}

export function createWebsocketRequest(input: {
  url: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic over every type: `unknown` would reject callers
  steps: ((...args: any[]) => any)[];
}) {
  moduleLogger.info(`Starting websocket request: ${input.url}`);

  const promise = new Resolvable();

  const socket = new WebSocket(input.url);

  socket.binaryType = 'arraybuffer';

  socket.addEventListener('error', (event) => {
    moduleLogger.error('Websocket error: %o', event);
  });

  socket.addEventListener('open', async () => {
    moduleLogger.info('Sending message 0');

    const request = await input.steps[0]();

    socket.send(pack(request));
  });

  const messageHandler = createWebsocketMessageHandler({
    socket,
    steps: input.steps.slice(1),
    promise,
  });

  socket.addEventListener('message', async (event) => {
    await messageHandler(new Uint8Array(event.data));
  });

  return { promise };
}
