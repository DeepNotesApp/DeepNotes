// The few Workers types used here, so the project doesn't depend on
// @cloudflare/workers-types

declare module 'cloudflare:workers' {
  export class DurableObject {
    constructor(state: unknown, env: unknown);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the bindings differ per Worker
    protected env: Record<string, any>;
  }
}

declare class WebSocketPair {
  0: WebSocket & { accept(): void };
  1: WebSocket & { accept(): void };
}

interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown, options?: { locationHint?: string }): DurableObjectStub;
}

interface ResponseInit {
  webSocket?: WebSocket;
}
