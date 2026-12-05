// A client has this long to answer a request for merged updates
const PENDING_REQUEST_TTL_MS = 30 * 1000;

/**
 * The requests this room made to its clients, and is still waiting for an
 * answer to. An answer is only believed once, and only if it comes in time:
 * otherwise anyone who can send a message could replay or forge one.
 */
export class PendingRequests {
  private readonly _expirations = new Map<string, number>();

  /** How many are remembered, expired or not */
  get size() {
    return this._expirations.size;
  }

  add(requestId: string) {
    const now = Date.now();

    for (const [id, expiresAt] of this._expirations) {
      if (expiresAt <= now) {
        this._expirations.delete(id);
      }
    }

    this._expirations.set(requestId, now + PENDING_REQUEST_TTL_MS);
  }

  /** True once per request, and only before it expires */
  take(requestId: string) {
    const expiresAt = this._expirations.get(requestId);

    this._expirations.delete(requestId);

    return expiresAt != null && expiresAt > Date.now();
  }
}
