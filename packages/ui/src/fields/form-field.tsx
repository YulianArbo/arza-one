import type { ComponentProps, JSX } from 'react';

import { Input } from '../components/input.js';
import { controlProps, FieldFrame, type FieldFrameProps } from './field-frame.js';

type FormFieldProps = FieldFrameProps & Omit<ComponentProps<'input'>, keyof FieldFrameProps>;

/** Campo con etiqueta visible, ayuda y mensaje de error asociados por aria-describedby. */
export function FormField({
  id,
  label,
  hint,
  help,
  error,
  required,
  ...input
}: FormFieldProps): JSX.Element {
  const field = { id, label, hint, help, error, required };
  return (
    <FieldFrame {...field}>
      <Input {...controlProps(field)} {...input} />
    </FieldFrame>
  );
}
