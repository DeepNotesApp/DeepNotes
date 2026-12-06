import { describe, expect, it } from 'vitest';

import { buttonVariants } from '../src/shared/ui/button/variants';
import { cn } from '../src/shared/ui/utils';

describe('cn', () => {
  it('lets the later Tailwind utility win', () => {
    expect(cn('px-4 px-2', 'px-6')).toBe('px-6');
  });

  it('drops falsy values', () => {
    expect(cn('a', false && 'b', undefined, 'c')).toBe('a c');
  });
});

describe('buttonVariants', () => {
  it('uses theme tokens only, never raw colors', () => {
    for (const variant of [
      'default',
      'secondary',
      'outline',
      'ghost',
      'destructive',
    ] as const) {
      expect(buttonVariants({ variant })).not.toMatch(
        /#[0-9a-f]{3,6}|\b(?:red|blue|green|gray|slate)-\d/,
      );
    }
  });

  it('applies size and variant', () => {
    const classes = buttonVariants({ variant: 'outline', size: 'lg' });

    expect(classes).toContain('h-12');
    expect(classes).toContain('bg-background');
  });
});
