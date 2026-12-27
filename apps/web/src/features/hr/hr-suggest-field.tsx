'use client';

import type { ReferenceList } from '@arza/contracts';
import { SearchSelectField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { usePaused } from '../../lib/use-paused';
import { useMunicipalities, useReferenceList } from '../organization/queries';

// Campo de texto con sugerencias de una lista oficial: se elige, o se escribe lo que no aparezca.

export type SuggestSource = ReferenceList | 'municipalities';

/** Lo que se necesita del campo; no se importa de hr-form para no cerrar un ciclo. */
interface SuggestedField {
  readonly key: string;
  readonly label: string;
  readonly value?: string;
  readonly required?: boolean;
  readonly hint?: string | undefined;
  readonly help?: string;
}

interface Props {
  readonly field: SuggestedField;
  readonly error: string | null;
}

interface FieldProps extends Props {
  readonly names: readonly string[];
  readonly value: string;
  readonly onChange: (value: string) => void;
}

function Field({ field, error, names, value, onChange }: FieldProps): JSX.Element {
  const { key, label, required, help, hint } = field;
  return (
    <SearchSelectField
      {...{ label, required, help, hint, error, value }}
      id={`hr-${key}`}
      name={key}
      allowText
      options={names.map((name) => ({ value: name, label: name }))}
      onValueChange={onChange}
    />
  );
}

/** «Soacha, Cundinamarca»; Bogotá no repite departamento. */
function MunicipalityField(props: Props): JSX.Element {
  const [value, setValue] = useState(props.field.value ?? '');
  const departments = useMunicipalities().data?.departments ?? [];
  const names = departments.flatMap(({ name: department, municipalities }) =>
    municipalities.map(({ name }) =>
      municipalities.length === 1 ? name : `${name}, ${department}`,
    ),
  );
  return <Field {...props} names={names} value={value} onChange={setValue} />;
}

function ListField(props: Props & { readonly list: ReferenceList }): JSX.Element {
  const [value, setValue] = useState(props.field.value ?? '');
  const names = useReferenceList(props.list, usePaused(value)).data?.data ?? [];
  return <Field {...props} names={names} value={value} onChange={setValue} />;
}

export function HrSuggestField(props: Props & { readonly source: SuggestSource }): JSX.Element {
  if (props.source === 'municipalities') return <MunicipalityField {...props} />;
  return <ListField {...props} list={props.source} />;
}
