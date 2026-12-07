'use client';

import {
  CONTRACT_AMENDMENT_KINDS,
  companySignerListResponseSchema,
  contractAmendmentCreatedSchema,
  extensionChangeSchema,
  hrPositionListResponseSchema,
  positionSalaryChangeSchema,
  prepareContractAmendmentSchema,
  WORK_MODES,
  workModeChangeSchema,
  type CompanySignerOption,
  type ContractAmendmentKind,
  type EmployeeDetail,
  type HrRef,
} from '@arza/contracts';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { NewRecord } from '../finance/ledger-ui';
import { useCatalog } from '../organization/queries';
import { HrForm, type HrField } from './hr-form';
import { useHrQuery } from './hr-queries';

// Preparar una prórroga u otrosí (B51, E4.2): Talento Humano elige el tipo, escribe el cambio,
// adjunta el PDF y elige quién firma por la empresa. Sale a firma del colaborador y luego de la
// Dirección; firmada, la plataforma aplica el cambio en su fecha (decisión 28).

const PREPARATION = prepareContractAmendmentSchema.omit({ change: true });
const FORM_SCHEMAS = {
  extension: extensionChangeSchema.omit({ kind: true }).extend(PREPARATION.shape),
  position_salary: positionSalaryChangeSchema.omit({ kind: true }).extend(PREPARATION.shape),
  work_mode: workModeChangeSchema.omit({ kind: true }).extend(PREPARATION.shape),
} as const;

const SALARY_BANDS = 'hr_salary_bands';
const PDF = { key: 'file_id', label: 'Modificación en PDF', accept: 'application/pdf' } as const;

interface AmendmentData {
  readonly record: EmployeeDetail;
  readonly signers: readonly CompanySignerOption[];
  readonly positions: readonly HrRef[];
  readonly bands: readonly { readonly value: string; readonly label: string }[];
}

function optionsOf(entries: Record<string, string>, except?: string) {
  return Object.entries(entries)
    .filter(([value]) => value !== except)
    .map(([value, label]) => ({ value, label }));
}

function changeFields(kind: ContractAmendmentKind, data: AmendmentData): readonly HrField[] {
  if (kind === 'extension') {
    return [{ key: 'new_ends_on', label: 'Nueva fecha de terminación', type: 'date' }];
  }
  const effective: HrField = {
    key: 'effective_on',
    label: 'Rige desde',
    type: 'date',
    value: bogotaToday(),
  };
  if (kind === 'work_mode') {
    return [
      effective,
      {
        key: 'work_mode',
        label: 'Nueva modalidad',
        options: optionsOf(WORK_MODES, data.record.employee.work_mode),
      },
    ];
  }
  return [
    effective,
    {
      key: 'position_id',
      label: 'Nuevo cargo principal',
      options: data.positions.map(({ id, name }) => ({ value: id, label: name })),
    },
    { key: 'salary_band', label: 'Banda salarial', options: data.bands },
    { key: 'salary', label: 'Salario mensual en pesos' },
  ];
}

function fieldsOf(kind: ContractAmendmentKind, data: AmendmentData): readonly HrField[] {
  return [
    ...changeFields(kind, data),
    {
      key: 'company_signer_id',
      label: 'Firma por la empresa',
      options: data.signers
        .filter(({ ready }) => ready)
        .map(({ id, name }) => ({ value: id, label: name })),
    },
    { key: 'message', label: 'Mensaje a quienes firman' },
  ];
}

/** El mensaje vacío viaja como nulo. */
function withMessage(values: Record<string, string>) {
  const message = values['message'];
  return { ...values, message: message === '' ? null : message };
}

/** El formulario es plano; la API recibe el cambio aparte de los datos de la firma. */
function requestOf(
  kind: ContractAmendmentKind,
  input: {
    readonly file_id: string;
    readonly company_signer_id: string;
    readonly message: string | null;
  },
) {
  const { file_id, company_signer_id, message, ...change } = input;
  return { change: { kind, ...change }, file_id, company_signer_id, message };
}

function AmendmentBodyForm(props: {
  readonly kind: ContractAmendmentKind;
  readonly data: AmendmentData;
  readonly onDone: () => void;
}): JSX.Element {
  const api = useApiClient();
  const [key] = useState(() => crypto.randomUUID());
  const common = {
    fields: fieldsOf(props.kind, props.data),
    attachment: PDF,
    prepare: withMessage,
    label: 'Enviar a firma',
    onDone: props.onDone,
    run: (input: Parameters<typeof requestOf>[1], csrfToken: string) =>
      api.post(`/v1/hr/employees/${props.data.record.employee.id}/contract/amendments`, {
        body: requestOf(props.kind, input),
        csrfToken,
        schema: contractAmendmentCreatedSchema,
        idempotencyKey: key,
      }),
  };
  if (props.kind === 'extension') return <HrForm {...common} schema={FORM_SCHEMAS.extension} />;
  if (props.kind === 'work_mode') return <HrForm {...common} schema={FORM_SCHEMAS.work_mode} />;
  return <HrForm {...common} schema={FORM_SCHEMAS.position_salary} />;
}

function AmendmentForm(props: {
  readonly kind: ContractAmendmentKind;
  readonly record: EmployeeDetail;
  readonly onDone: () => void;
}): JSX.Element {
  const signers = useHrQuery('/v1/hr/employees/company-signers', companySignerListResponseSchema);
  const positions = useHrQuery('/v1/hr/vacancies/positions', hrPositionListResponseSchema);
  const bands = (useCatalog(SALARY_BANDS).data?.items ?? [])
    .filter(({ is_active }) => is_active)
    .map(({ code, label }) => ({ value: code, label }));
  return (
    <QueryState query={signers} loadingLabel="Cargando firmantes">
      {({ data: availableSigners }) => (
        <QueryState query={positions} loadingLabel="Cargando cargos">
          {({ data: availablePositions }) => (
            <AmendmentBodyForm
              kind={props.kind}
              data={{
                record: props.record,
                signers: availableSigners,
                positions: availablePositions,
                bands,
              }}
              onDone={props.onDone}
            />
          )}
        </QueryState>
      )}
    </QueryState>
  );
}

const DESCRIPTIONS: Record<ContractAmendmentKind, string> = {
  extension: 'La nueva terminación rige cuando todos firman.',
  position_salary: 'El cargo y el salario cambian desde la fecha indicada, una vez firmado.',
  work_mode: 'La modalidad cambia desde la fecha indicada, una vez firmado.',
};

/** Un botón por tipo de modificación; la prórroga solo para contratos a término fijo. */
export function PrepareAmendment(props: {
  readonly record: EmployeeDetail;
  readonly kinds: readonly ContractAmendmentKind[];
}): JSX.Element {
  return (
    <div className="flex flex-wrap gap-3">
      {props.kinds.map((kind) => (
        <NewRecord
          key={kind}
          allowed
          variant="outline"
          label={`Preparar ${CONTRACT_AMENDMENT_KINDS[kind].toLowerCase()}`}
          title={`Preparar ${CONTRACT_AMENDMENT_KINDS[kind].toLowerCase()}`}
          description={DESCRIPTIONS[kind]}
        >
          {(close) => <AmendmentForm kind={kind} record={props.record} onDone={close} />}
        </NewRecord>
      ))}
    </div>
  );
}
