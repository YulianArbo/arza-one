import type { ComponentProps, JSX, ReactNode } from 'react';

import { Label } from '../components/label.js';
import { FieldHelp } from './field-help.js';

/** Lo que comparten todos los campos: etiqueta, asterisco, globo de ayuda, ayuda y error. */
export interface FieldFrameProps {
  readonly id: string;
  readonly label: string;
  /** Ayuda breve debajo del campo (16.4). */
  readonly hint?: string | undefined;
  /** Explicación más larga, en un globo que se abre con el botón «?». */
  readonly help?: string | undefined;
  /** Mensaje del problema; se anuncia al lector de pantalla (16.6). */
  readonly error?: string | null | undefined;
  /**
   * Un campo es obligatorio salvo que su etiqueta diga «(opcional…)». Los filtros y las búsquedas
   * lo dicen con `required={false}`.
   */
  readonly required?: boolean | undefined;
}

/** «(opcional…)», «(si no aplica)», «(déjela vacía…)»: la etiqueta ya dice cuándo se llena. */
const OPTIONAL_LABEL = /\((?:opcional|si |solo si|obligatoria si|vacío|déjela)/iu;

function isRequired({ label, required }: FieldFrameProps): boolean {
  return required ?? !OPTIONAL_LABEL.test(label);
}

/** Atributos que unen el control con su etiqueta, su ayuda y su error (16.6). */
export function controlProps(
  field: FieldFrameProps,
): Pick<ComponentProps<'input'>, 'id' | 'aria-required' | 'aria-invalid' | 'aria-describedby'> {
  const describedBy = [
    field.hint === undefined ? null : `${field.id}-ayuda`,
    field.error ? `${field.id}-error` : null,
  ].filter((id) => id !== null);
  return {
    id: field.id,
    'aria-required': isRequired(field) ? true : undefined,
    'aria-invalid': field.error ? true : undefined,
    'aria-describedby': describedBy.length === 0 ? undefined : describedBy.join(' '),
  };
}

export function FieldFrame({
  children,
  ...field
}: FieldFrameProps & { readonly children: ReactNode }): JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <Label
          id={`${field.id}-etiqueta`}
          htmlFor={field.id}
          {...(isRequired(field) ? { 'data-required': '' } : {})}
        >
          {field.label}
        </Label>
        {field.help === undefined ? null : (
          <FieldHelp labelId={`${field.id}-etiqueta`} text={field.help} />
        )}
      </div>
      {children}
      {field.hint === undefined ? null : (
        <p id={`${field.id}-ayuda`} className="text-xs text-muted-foreground">
          {field.hint}
        </p>
      )}
      {field.error ? (
        <p id={`${field.id}-error`} className="text-xs font-medium text-destructive">
          {field.error}
        </p>
      ) : null}
    </div>
  );
}
