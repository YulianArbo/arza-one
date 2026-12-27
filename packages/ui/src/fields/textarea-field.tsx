import type { ComponentProps, JSX } from 'react';

import { Textarea } from '../components/textarea.js';
import { controlProps, FieldFrame, type FieldFrameProps } from './field-frame.js';

type TextareaFieldProps = FieldFrameProps & Omit<ComponentProps<'textarea'>, keyof FieldFrameProps>;

/** Texto largo con etiqueta visible, ayuda y mensaje de error, como FormField. */
export function TextareaField({
  id,
  label,
  hint,
  help,
  error,
  required,
  ...textarea
}: TextareaFieldProps): JSX.Element {
  const field = { id, label, hint, help, error, required };
  return (
    <FieldFrame {...field}>
      <Textarea rows={3} {...controlProps(field)} {...textarea} />
    </FieldFrame>
  );
}
