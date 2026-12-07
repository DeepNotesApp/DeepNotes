import { once } from 'lodash';

import { mainLogger } from './logger';
import { Resolvable } from './resolvable';

const classLogger = mainLogger.sub('ClientSocket');

const FIRST_RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 5000;

/** A socket still not open after this is given up and replaced. */
const OPEN_TIMEOUT_MS = 15_000;

export const ClientSocket = once(
  () =>
    class ClientSocket {
      /** The sockets that want to be connected. */
      static readonly live = new Set<ClientSocket>();

      /**
       * For when the app comes back. Whatever waits to retry does it now.
       * `stale` says the app was away long enough for an open socket to be dead
       * without having been told, so each one is replaced.
       */
      static wake(input: { stale: boolean }) {
        for (const socket of [...ClientSocket.live]) {
          socket.wake(input);
        }
      }

      connectPromise?: Resolvable;

      socket?: WebSocket;

      #retryDelay = FIRST_RETRY_DELAY_MS;
      #retryTimer?: ReturnType<typeof setTimeout>;
      #openTimer?: ReturnType<typeof setTimeout>;

      /** Identifies the `beforeConnect` being waited for, if there is one. */
      #preparing?: symbol;

      /**
       * `beforeConnect` runs before every connection, the first one and each
       * retry. While it resolves to false there is no connection yet.
       */
      constructor(
        readonly url: string,
        readonly beforeConnect?: () => Promise<boolean>,
      ) {}

      // For subclasses

      onOpen() {}
      onMessage(_data: ArrayBuffer) {}
      /** The connection is gone: what was sent may not have arrived. */
      onSocketLost() {}

      connect() {
        ClientSocket.live.add(this);

        if (this.socket != null || this.#preparing != null) {
          return;
        }

        clearTimeout(this.#retryTimer);

        this.connectPromise ??= new Resolvable();

        if (this.beforeConnect == null) {
          this.#open();
        } else {
          void this.#prepareAndOpen(this.beforeConnect);
        }
      }

      async #prepareAndOpen(beforeConnect: () => Promise<boolean>) {
        const preparing = Symbol();
        this.#preparing = preparing;

        let ready = false;

        try {
          ready = await beforeConnect();
        } catch (error) {
          classLogger.info('Not ready to connect %o', error);
        }

        // Disconnected meanwhile
        if (this.#preparing !== preparing) {
          return;
        }

        this.#preparing = undefined;

        if (ready) {
          this.#open();
        } else {
          this.#retryLater();
        }
      }

      #open() {
        const socket = new WebSocket(this.url);

        this.socket = socket;

        socket.binaryType = 'arraybuffer';

        this.#openTimer = setTimeout(() => {
          this.#drop();
          this.#retryLater();
        }, OPEN_TIMEOUT_MS);

        socket.addEventListener('error', (event) => {
          if (this.socket === socket) {
            console.error('Websocket error:', event);
          }
        });

        socket.addEventListener('open', (event) => {
          if (this.socket !== socket) {
            return;
          }

          classLogger.info('Websocket opened %o', event);

          clearTimeout(this.#openTimer);

          this.connectPromise?.resolve();
          this.connectPromise = undefined;

          this.onOpen();
        });

        socket.addEventListener('message', (event) => {
          if (this.socket !== socket) {
            return;
          }

          // Not on open: a server may accept a connection only to close it
          this.#retryDelay = FIRST_RETRY_DELAY_MS;

          this.onMessage(event.data);
        });

        socket.addEventListener('close', (event) => {
          if (this.socket !== socket) {
            return;
          }

          classLogger.info('Websocket closed %o', event);

          this.#drop();
          this.#retryLater();
        });
      }

      #drop() {
        clearTimeout(this.#openTimer);

        const socket = this.socket;

        if (socket == null) {
          return;
        }

        this.socket = undefined;

        socket.close();

        this.onSocketLost();
      }

      #retryLater() {
        const delay = this.#retryDelay;

        this.#retryDelay = Math.min(MAX_RETRY_DELAY_MS, delay * 2);

        clearTimeout(this.#retryTimer);

        this.#retryTimer = setTimeout(
          () => this.connect(),
          delay + delay * Math.random(),
        );
      }

      wake(input: { stale: boolean }) {
        // Already on its way
        if (this.#preparing != null || (!input.stale && this.socket != null)) {
          return;
        }

        this.#retryDelay = FIRST_RETRY_DELAY_MS;

        this.#drop();
        this.connect();
      }

      disconnect() {
        ClientSocket.live.delete(this);

        clearTimeout(this.#retryTimer);

        this.#preparing = undefined;
        this.connectPromise = undefined;

        this.#drop();
      }

      get connected() {
        return this.socket?.readyState === WebSocket.OPEN;
      }

      send(message: Uint8Array, callback?: () => void) {
        if (this.connected) {
          this.socket?.send(message);

          callback?.();
        } else {
          void this.connectPromise?.then(() => {
            this.socket?.send(message);

            callback?.();
          });
        }
      }
    },
);
