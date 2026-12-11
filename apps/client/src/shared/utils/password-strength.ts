export type PasswordScore = 0 | 1 | 2 | 3 | 4;

/** How a zxcvbn score is shown. The colors are tokens: they suit both themes. */
export const PASSWORD_STRENGTHS: Record<
  PasswordScore,
  { label: string; color: string }
> = {
  0: { label: 'Very weak', color: 'var(--destructive)' },
  1: { label: 'Weak', color: 'var(--destructive)' },
  2: { label: 'Fair', color: 'var(--warning)' },
  3: { label: 'Good', color: 'var(--success)' },
  4: { label: 'Strong', color: 'var(--success)' },
};
