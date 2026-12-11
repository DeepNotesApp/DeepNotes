/** What a client was asked to merge, which its answer has to match */
export interface MergeRequest {
  updateIndex: number;
  /** The page's keyring as it was then */
  pageKeyring: Uint8Array;
  rotation: boolean;
  snapshot: boolean;
}

// A client has this long to answer a request for merged updates: it downloads
// the page's whole log first, and uploads it merged
const PENDING_REQUEST_TTL_MS = 5 * 60 * 1000;

/**
 * The requests this room made to its clients, and is still waiting for an
 * answer to. An answer is only believed once, and only if it comes in time:
 * otherwise anyone who can send a message could replay or forge one.
 */
export class PendingRequests<Request> {
  private readonly _requests = new Map<
    string,
    { request: Request; expiresAt: number }
  >();

  /** How many are remembered, expired or not */
  get size() {
    return this._requests.size;
  }

  add(requestId: string, request: Request) {
    const now = Date.now();

    for (const [id, { expiresAt }] of this._requests) {
      if (expiresAt <= now) {
        this._requests.delete(id);
      }
    }

    this._requests.set(requestId, {
      request,
      expiresAt: now + PENDING_REQUEST_TTL_MS,
    });
  }

  /** What was asked: once per request, and only before it expires */
  take(requestId: string): Request | undefined {
    const pending = this._requests.get(requestId);

    this._requests.delete(requestId);

    return pending != null && pending.expiresAt > Date.now()
      ? pending.request
      : undefined;
  }
}
