import { cva, type VariantProps } from 'class-variance-authority';

// How each variant is meant:
//   default              the one main action of a view, a dialog or a form
//   outline              any other action
//   ghost                an action that must not draw attention, such as "Cancel"
//   destructive          the last step of something that cannot be undone
//   destructive-outline  what leads to that step
export const buttonVariants = cva(
  'relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md border border-transparent font-medium whitespace-nowrap no-underline transition-colors select-none disabled:cursor-default disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground not-disabled:hover:bg-primary/90',
        outline:
          'border-input bg-transparent text-foreground not-disabled:hover:bg-hover',
        ghost: 'bg-transparent text-foreground not-disabled:hover:bg-hover',
        destructive:
          'bg-destructive text-destructive-foreground not-disabled:hover:bg-destructive/90',
        'destructive-outline':
          'border-destructive/45 bg-transparent text-destructive not-disabled:hover:bg-destructive/10',
      },
      size: {
        default: 'min-h-(--control) px-3.5 py-1 text-sm',
        /** The call to action of a public page */
        lg: 'min-h-12 px-6 py-2 text-base',
        /** Only an icon: say what it does with `aria-label` */
        icon: 'size-(--control) p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export type ButtonVariants = VariantProps<typeof buttonVariants>;
