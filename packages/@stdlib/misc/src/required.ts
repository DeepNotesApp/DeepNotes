// For a value that comes from outside the type system (a server's answer, what
// was stored, a database invariant, an environment variable) and is known to be
// there. Unlike a `!`, it fails where the guarantee breaks, saying what was
// missing.
//
// Not for values our own code makes or passes on: those get types that carry
// the guarantee (an argument, a narrowed type, a returned value), so that no
// check is needed. If `required` is reaching for state set by an earlier call,
// the state is in the wrong place.
export function required<T>(value: T | null | undefined, what: string): T {
  if (value == null) {
    throw new Error(`Missing ${what}`);
  }

  return value;
}
