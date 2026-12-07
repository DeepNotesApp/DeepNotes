import { shallowRef } from 'vue';

export interface PagePathSource {
  /** Whether the user can ask the server for anything. */
  loggedIn(): boolean;

  /** The path the server remembers for a page. */
  load(pageId: string): Promise<string[]>;

  /** The page that starts every path of the user, if they have one. */
  rootPageId(): Promise<string | undefined>;

  onError(error: unknown): void;
}

/**
 * The breadcrumb: the pages from the root down to the one on screen, plus the
 * ones deeper that the user came back from.
 */
export class PagePath {
  private readonly source: PagePathSource;

  private readonly list = shallowRef<readonly string[]>([]);

  /** Tells which `enter` is the latest, so an old answer cannot overwrite it. */
  private generation = 0;

  constructor(input: { source: PagePathSource }) {
    this.source = input.source;
  }

  get ids(): readonly string[] {
    return this.list.value;
  }

  get first(): string | undefined {
    return this.list.value[0];
  }

  get last(): string | undefined {
    return this.list.value.at(-1);
  }

  indexOf(pageId: string | undefined): number {
    return this.list.value.indexOf(pageId ?? '');
  }

  /** The page before `pageId` on the path, if any. */
  before(pageId: string | undefined): string | undefined {
    const index = this.indexOf(pageId);

    return index > 0 ? this.list.value[index - 1] : undefined;
  }

  /** The page after `pageId` on the path, if any. */
  after(pageId: string | undefined): string | undefined {
    const index = this.indexOf(pageId);

    return index >= 0 ? this.list.value[index + 1] : undefined;
  }

  /** Makes room for a page the user has just arrived at. */
  async enter(pageId: string, parentPageId?: string) {
    const generation = ++this.generation;

    if (this.list.value.includes(pageId)) {
      // Already on the path: it stays as it is
      return;
    }

    const parentIndex =
      parentPageId == null ? -1 : this.list.value.indexOf(parentPageId);

    if (parentIndex >= 0) {
      // Came from a page on the path: continue from there
      this.list.value = [...this.list.value.slice(0, parentIndex + 1), pageId];
      return;
    }

    // Came from outside the path: ask the server
    if (this.source.loggedIn()) {
      try {
        const path = await this.source.load(pageId);

        if (generation === this.generation) {
          this.list.value = path;
        }

        return;
      } catch (error) {
        this.source.onError(error);
      }
    }

    // No answer: the page starts a path of its own
    const rootPageId = this.source.loggedIn()
      ? await this.source.rootPageId()
      : undefined;

    const path = rootPageId == null ? [pageId] : [rootPageId, pageId];

    if (generation === this.generation) {
      this.list.value = path;
    }
  }
}
