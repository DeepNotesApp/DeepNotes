/**
 * A limit on how much one connection may do: it can spend up to `capacity` at
 * once, and gets back `perSecond` of it as time passes.
 */
export class TokenBucket {
  private _tokens: number;
  private _filledAt: number;

  constructor(
    private readonly _capacity: number,
    private readonly _perSecond: number,
    private readonly _now: () => number = Date.now,
  ) {
    this._tokens = _capacity;
    this._filledAt = _now();
  }

  /** Spends `cost`; false, spending nothing, when that much is not there */
  take(cost = 1) {
    const now = this._now();

    this._tokens = Math.min(
      this._capacity,
      this._tokens + ((now - this._filledAt) / 1000) * this._perSecond,
    );
    this._filledAt = now;

    if (cost > this._tokens) {
      return false;
    }

    this._tokens -= cost;

    return true;
  }
}
