import { computed, useId } from 'vue';

/** What every field takes, whatever the control in it. */
export interface FieldProps {
  label?: string;
  /** Always shown below */
  hint?: string;
  /** Shown on an icon beside the label, for what few need to know */
  help?: string;
  /** What is wrong with it */
  error?: string;
}

/** The control's id, and what ties it to its error and hint. */
export function useField(props: FieldProps & { id?: string }) {
  const generated = useId();
  const id = computed(() => props.id ?? generated);

  const describedBy = computed(
    () =>
      [
        props.error ? `${id.value}-error` : undefined,
        props.hint ? `${id.value}-hint` : undefined,
      ]
        .filter((part) => part != null)
        .join(' ') || undefined,
  );

  return { id, describedBy };
}
