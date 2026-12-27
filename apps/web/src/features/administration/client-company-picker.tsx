'use client';

import { FormField, SelectField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useParties } from '../parties/queries';

// Empresa cliente de una persona del portal (B22A): se busca entre las organizaciones de Terceros
// con el papel de cliente activo. La API revisa igual que lo sea. También la usa el proyecto del
// sitio para decir de qué cliente es (B49, E6).

interface SavedCompany {
  readonly id: string;
  readonly name: string;
}

function useCompanyOptions(
  search: string,
  current: SavedCompany | null,
): readonly { readonly value: string; readonly label: string }[] {
  const parties = useParties({ q: search, role: 'customer', status: 'active' }, null).data?.data;
  const companies = (parties ?? []).filter((party) => party.kind === 'organization');
  const missing = companies.every((party) => party.id !== current?.id);
  const kept = current !== null && missing ? [current] : [];
  return [
    { value: '', label: companies.length === 0 ? 'Sin resultados' : 'Elija la empresa' },
    ...[...kept, ...companies].map((party) => ({ value: party.id, label: party.name })),
  ];
}

export function ClientCompanyPicker(props: {
  /** Inicio de los identificadores de sus campos. */
  readonly prefix: string;
  readonly hint: string;
  /** La empresa ya guardada, para que aparezca aunque no esté entre los resultados. */
  readonly current?: SavedCompany | null;
  readonly value: string;
  readonly error: string | null;
  readonly onChange: (partyId: string) => void;
}): JSX.Element {
  const [search, setSearch] = useState('');
  const options = useCompanyOptions(search, props.current ?? null);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField
        id={`${props.prefix}-buscar-empresa`}
        label="Buscar la empresa cliente"
        required={false}
        type="search"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          props.onChange('');
        }}
      />
      <SelectField
        id={`${props.prefix}-empresa`}
        label="Empresa cliente"
        hint={props.hint}
        options={options}
        value={props.value}
        error={props.error ?? undefined}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
    </div>
  );
}
