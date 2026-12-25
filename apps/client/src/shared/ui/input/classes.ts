/**
 * The box of every field. Focus is an outline, not a ring. Text is 16px on
 * phones, where iOS zooms into a focused field with smaller text.
 */
export const fieldClasses =
  'w-full min-w-0 rounded-md border border-input bg-background text-foreground transition-colors placeholder:text-muted-foreground hover:border-muted-foreground focus:border-ring focus:outline-1 focus:outline-ring disabled:cursor-default disabled:opacity-60 disabled:hover:border-input aria-invalid:border-destructive [&[readonly]]:border-dashed [&[readonly]]:border-border [&[readonly]]:text-muted-foreground max-md:text-base';
