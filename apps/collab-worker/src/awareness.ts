const AWARENESS_TTL_MS = 30 * 1000;

/**
 * Who is currently on a page (cursors and names), kept for a short while so
 * that someone joining can see them. It lives in the page's Durable Object,
 * which is the only place all of its connections meet, so it needs no storage.
 */
export class AwarenessStore {
  private readonly _updates = new Map<
    string,
    { data: Uint8Array; expiresAt: number }
  >();

  /** How many are remembered, expired or not */
  get size() {
    return this._updates.size;
  }

  add(updates: Uint8Array[]) {
    const now = Date.now();

    for (const [key, entry] of this._updates) {
      if (entry.expiresAt <= now) {
        this._updates.delete(key);
      }
    }

    for (const data of updates) {
      // The same update seen again only renews its expiration
      this._updates.set(Buffer.from(data).toString('base64'), {
        data,
        expiresAt: now + AWARENESS_TTL_MS,
      });
    }
  }

  list() {
    const now = Date.now();

    return [...this._updates.values()]
      .filter((entry) => entry.expiresAt > now)
      .sort((a, b) => a.expiresAt - b.expiresAt)
      .map((entry) => entry.data);
  }
}
