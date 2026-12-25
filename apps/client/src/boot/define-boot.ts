import type { Pinia } from 'pinia';
import type { App } from 'vue';

export interface BootContext {
  app: App;
  store: Pinia;
}

/**
 * A step of the startup. They run in order, each waiting for the one before,
 * before the router makes its first navigation (src/entry-client.ts,
 * src/entry-server.ts).
 */
export type Boot = (context: BootContext) => void | Promise<void>;

export const defineBoot = (boot: Boot): Boot => boot;
