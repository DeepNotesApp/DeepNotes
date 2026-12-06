/**
 * How the canvas code looks at the page on screen. The models ask this, never
 * `document`, so they run without a browser and a spec can say where things
 * are drawn.
 */
export interface CanvasDom {
  query<T extends Element = HTMLElement>(selector: string): T | null;
  queryAll<T extends Element = HTMLElement>(selector: string): T[];
}

/** The real thing: what is in the browser's document. */
export const browserDom: CanvasDom = {
  query: <T extends Element>(selector: string) =>
    document.querySelector<T>(selector),
  queryAll: <T extends Element>(selector: string) =>
    Array.from(document.querySelectorAll<T>(selector)),
};

/** Nothing is drawn. */
export const emptyDom: CanvasDom = {
  query: () => null,
  queryAll: () => [],
};
