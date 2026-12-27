import type { ComponentProps, JSX } from 'react';

import { Select } from '../components/select.js';
import { controlProps, FieldFrame, type FieldFrameProps } from './field-frame.js';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

interface SelectFieldProps
  extends FieldFrameProps, Omit<ComponentProps<'select'>, keyof FieldFrameProps> {
  readonly options: readonly SelectOption[];
}

/** Lista desplegable con etiqueta visible y ayuda asociada (16.4 y 16.6). */
export function SelectField({
  id,
  label,
  hint,
  help,
  error,
  required,
  options,
  ...select
}: SelectFieldProps): JSX.Element {
  const field = { id, label, hint, help, error, required };
  return (
    <FieldFrame {...field}>
      <Select {...controlProps(field)} {...select}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </FieldFrame>
  );
}
