// The few Workers types used here, so the project doesn't depend on
// @cloudflare/workers-types

declare class WebSocketPair {
  0: WebSocket & { accept(): void };
  1: WebSocket & { accept(): void };
}

interface ResponseInit {
  webSocket?: WebSocket;
}
