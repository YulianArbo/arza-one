'use client';

import {
  contractFormFields,
  type ContractFormField,
  type ContractOptions,
  type ContractParticulars,
} from '@arza/contracts';
import { FormField, SelectField, TextareaField } from '@arza/ui';
import type { ChangeEvent, JSX } from 'react';

import type { SummaryField } from '../../components/form-summary';

// La ficha del formato oficial (B52, etapa 4): los datos propios de cada contrato aprobado y quién
// representa a la empresa. Con ellos y con el contrato se llena el Word oficial.

const SIGNER_ID = 'contrato-representante';

function fieldId(key: string): string {
  return `contrato-ficha-${key}`;
}

/** Los campos de la ficha para el resumen de errores. */
export function particularsSummary(code: string): readonly SummaryField[] {
  return [
    { field: 'company_signer_id', id: SIGNER_ID, label: 'Quién firma por la empresa' },
    ...contractFormFields(code).map(({ key, label }) => ({ field: key, id: fieldId(key), label })),
  ];
}

interface ControlProps {
  readonly field: ContractFormField;
  readonly value: string;
  readonly error: string | undefined;
  readonly onChange: (value: string) => void;
}

type Changed = ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;

function Control({ field, value, error, ...props }: ControlProps): JSX.Element {
  const onChange = (event: Changed): void => {
    props.onChange(event.target.value);
  };
  const common = {
    onChange,
    id: fieldId(field.key),
    label: field.label,
    value,
    ...(field.help !== undefined && { help: field.help }),
    ...(field.optional === true && { required: false }),
  };
  if (field.options !== undefined) {
    const options = field.options.map((label) => ({ value: label, label }));
    return (
      <SelectField
        {...common}
        options={[{ value: '', label: 'Elija una opción' }, ...options]}
        error={error}
      />
    );
  }
  if (field.kind === 'long') {
    return <TextareaField {...common} rows={3} maxLength={2000} error={error ?? null} />;
  }
  return (
    <FormField
      {...common}
      type={field.kind === 'date' ? 'date' : 'text'}
      {...(field.kind === 'integer' && { inputMode: 'numeric' as const })}
      {...(field.kind === 'money' && { inputMode: 'decimal' as const })}
      error={error}
    />
  );
}

export function ParticularsFields(props: {
  readonly code: string;
  readonly particulars: ContractParticulars;
  readonly companySignerId: string;
  readonly companySigners: ContractOptions['company_signers'];
  readonly problems: Readonly<Record<string, string>>;
  readonly set: (patch: {
    readonly particulars?: ContractParticulars;
    readonly companySignerId?: string;
  }) => void;
}): JSX.Element {
  const signers = props.companySigners.map(({ id, name }) => ({ value: id, label: name }));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        id={SIGNER_ID}
        label="Quién firma por la empresa"
        help="Una persona de la Dirección con su documento registrado en Terceros."
        options={[{ value: '', label: 'Elija la persona' }, ...signers]}
        value={props.companySignerId}
        error={props.problems['company_signer_id']}
        onChange={(event) => {
          props.set({ companySignerId: event.target.value });
        }}
      />
      {contractFormFields(props.code).map((field) => (
        <Control
          key={field.key}
          field={field}
          value={props.particulars[field.key] ?? ''}
          error={props.problems[field.key]}
          onChange={(value) => {
            props.set({ particulars: { ...props.particulars, [field.key]: value } });
          }}
        />
      ))}
    </div>
  );
}
