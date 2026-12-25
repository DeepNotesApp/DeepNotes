/**
 * The box of every field. Focus is an outline, not a ring. On touch screens the
 * text is 16px: iOS zooms into a focused field with smaller text.
 */
export const fieldClasses =
  'w-full min-w-0 rounded-md border border-input bg-background px-(--control-x) text-sm text-foreground transition-colors placeholder:text-muted-foreground hover:border-muted-foreground focus:border-ring focus:outline-1 focus:outline-ring disabled:cursor-default disabled:opacity-50 disabled:hover:border-input aria-invalid:border-destructive pointer-coarse:text-base [&[readonly]]:border-border [&[readonly]]:bg-muted [&[readonly]]:text-muted-foreground';
