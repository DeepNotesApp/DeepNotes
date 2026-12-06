// For a value the code guarantees but the types cannot show. Unlike a `!`, it
// fails where the guarantee breaks, saying what was missing.
export function required<T>(value: T | null | undefined, what: string): T {
  if (value == null) {
    throw new Error(`Missing ${what}`);
  }

  return value;
}
