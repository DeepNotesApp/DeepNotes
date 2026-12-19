import { cva, type VariantProps } from 'class-variance-authority';

// Quasar's `.bg-primary` and `.bg-secondary` are !important and unlayered, so
// they beat a plain `hover:bg-*` on the same element: those two hovers carry
// `!` (layered !important beats unlayered !important) until Quasar is gone.
// Tailwind runs without its reset here (Quasar owns the base styles), so the
// base classes also undo what the browser gives a <button> or <a>.
export const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent font-medium whitespace-nowrap no-underline transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90!',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80!',
        outline:
          'border-input bg-background text-foreground hover:bg-secondary',
        ghost: 'bg-transparent text-foreground hover:bg-secondary',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      },
      size: {
        sm: 'h-8 px-3 text-sm',
        default: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export type ButtonVariants = VariantProps<typeof buttonVariants>;
