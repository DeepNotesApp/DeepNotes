export class Resolvable<T = void> implements Promise<T> {
  readonly [Symbol.toStringTag]: string = 'Resolvable';

  readonly resolve: (value: T) => void;
  readonly reject: (reason?: unknown) => void;

  private _resolved = false;
  get resolved(): boolean {
    return this._resolved;
  }

  private _rejected = false;
  get rejected(): boolean {
    return this._rejected;
  }

  private _settleListeners: (() => void)[] = [];
  settle(callback: () => void) {
    this._settleListeners.push(callback);
  }

  get settled(): boolean {
    return this._resolved || this._rejected;
  }

  private readonly _promise: Promise<T>;

  constructor() {
    // The executor runs at once, replacing these before they can be called
    let settleWith: (value: T) => void = () => undefined;
    let failWith: (reason?: unknown) => void = () => undefined;

    this._promise = new Promise<T>((resolve, reject) => {
      settleWith = resolve;
      failWith = reject;
    });

    this.resolve = (value) => {
      this._resolved = true;
      settleWith(value);
      this._notifySettled();
    };
    this.reject = (reason) => {
      this._rejected = true;
      failWith(reason);
      this._notifySettled();
    };
  }

  private _notifySettled() {
    for (const listener of this._settleListeners) {
      listener();
    }
  }

  then<TResult1 = T, TResult2 = never>(
    onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
    // As Promise declares it
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onrejected?: ((reason?: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this._promise.then(onfulfilled, onrejected);
  }
  catch<TResult = never>(
    // As Promise declares it
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onrejected?: ((reason?: any) => TResult | PromiseLike<TResult>) | null,
  ): Promise<T | TResult> {
    return this._promise.catch(onrejected);
  }
  finally(onfinally?: (() => void) | null): Promise<T> {
    return this._promise.finally(onfinally);
  }
}
