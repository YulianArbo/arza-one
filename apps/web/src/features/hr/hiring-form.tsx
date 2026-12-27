'use client';

import {
  companySignerListResponseSchema,
  CONTRACT_TYPES,
  hireCandidateSchema,
  hrCreatedResponseSchema,
  hrPositionListResponseSchema,
  WORK_MODES,
  type CatalogItem,
  type Candidate,
  type CompanySignerOption,
  type FileListResponse,
  type HrRef,
} from '@arza/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { useFiles } from '../files/queries';
import { NewRecord } from '../finance/ledger-ui';
import { useCatalog } from '../organization/queries';
import { usePermissions } from '../session/permissions';
import { HrForm, type HrField } from './hr-form';
import { useHrQuery } from './hr-queries';

export function PrepareHiring({ candidate }: { readonly candidate: Candidate }): JSX.Element {
  const { can } = usePermissions();
  if (candidate.employee_id !== null && can('hr.employee.read')) {
    return (
      <Link
        className="underline"
        href={`/app/talento-y-sst/colaboradores/${candidate.employee_id}`}
      >
        Abrir ficha laboral
      </Link>
    );
  }
  return (
    <NewRecord
      allowed={candidate.stage === 'selected' && can('hr.employee.manage')}
      label="Preparar contrato"
      title="Preparar contrato laboral"
      description={candidate.name}
    >
      {(close) => <HiringForm candidate={candidate} onDone={close} />}
    </NewRecord>
  );
}

function positionField(positions: readonly HrRef[]): HrField {
  return {
    key: 'position_id',
    label: 'Cargo',
    options: positions.map(({ id, name }) => ({ value: id, label: name })),
  };
}

/** La terminación solo se pide si el contrato la lleva. */
const END_FIELDS: readonly HrField[] = [
  {
    key: 'ends_on',
    label: 'Fecha de terminación',
    type: 'date',
    showWhen: { key: 'contract_type', value: ['fixed', 'apprenticeship'] },
  },
  {
    key: 'ends_on',
    label: 'Fecha estimada de terminación',
    required: false,
    help: 'El contrato por obra termina cuando termina la obra. Escríbala solo si la conoce.',
    type: 'date',
    showWhen: { key: 'contract_type', value: 'work' },
  },
];

/** Datos del contrato que no dependen de otras consultas. */
function hiringDetailFields(bands: readonly SalaryBand[]): readonly HrField[] {
  return [
    { key: 'hire_date', label: 'Fecha de ingreso', type: 'date', value: bogotaToday() },
    {
      key: 'contract_type',
      label: 'Tipo de contrato',
      options: Object.entries(CONTRACT_TYPES).map(([value, label]) => ({ value, label })),
    },
    ...END_FIELDS,
    {
      key: 'work_mode',
      label: 'Modalidad',
      options: Object.entries(WORK_MODES).map(([value, label]) => ({ value, label })),
    },
    {
      key: 'salary_band',
      label: 'Banda salarial',
      help: 'El rango de salario del cargo. Quien no tiene permiso para ver salarios ve solo la banda.',
      options: bands
        .filter(({ is_active }) => is_active)
        .map(({ code, label }) => ({ value: code, label })),
    },
    {
      key: 'salary',
      label: 'Salario mensual en pesos',
      help: 'Sin puntos de miles ni signo de pesos. Por ejemplo: 2500000.',
    },
    { key: 'work_email', label: 'Correo de la cuenta de trabajo', type: 'email' },
  ];
}

const DOCUMENT_FIELD: HrField = {
  key: 'document',
  label: 'Documento del contrato',
  options: [
    { value: 'official', label: 'Generarlo con el formato oficial' },
    { value: 'own', label: 'Adjuntar un PDF ya elaborado' },
  ],
  value: 'official',
  help: 'Con el formato oficial, la plataforma llena el contrato con la ficha. Usted lo revisa antes de enviarlo a firma.',
};

function contractFileField(files: FileListResponse['data']): HrField {
  return {
    key: 'contract_file_id',
    label: 'PDF disponible',
    showWhen: { key: 'document', value: 'own' },
    options: files
      .filter((item) => item.status === 'available' && item.mime_type === 'application/pdf')
      .map(({ id, file_name }) => ({ value: id, label: file_name })),
  };
}

function companySignerField(signers: readonly CompanySignerOption[]): HrField {
  return {
    key: 'company_signer_id',
    label: 'Firma por la empresa',
    options: signers
      .filter(({ ready }) => ready)
      .map(({ id, name }) => ({ value: id, label: name })),
  };
}

function hiringFields(
  positions: readonly HrRef[],
  signers: readonly CompanySignerOption[],
  files: FileListResponse['data'],
  bands: readonly SalaryBand[],
): readonly HrField[] {
  return [
    positionField(positions),
    ...hiringDetailFields(bands),
    companySignerField(signers),
    DOCUMENT_FIELD,
    contractFileField(files),
    { key: 'message', label: 'Mensaje a la persona que firma (opcional)' },
  ];
}

/** Opciones del catálogo «Bandas salariales» (decisión 8 del B35). */
const SALARY_BANDS = 'hr_salary_bands';
type SalaryBand = CatalogItem;

/** La terminación y el mensaje vacíos viajan como nulos. */
function hiringBody(values: Record<string, string>) {
  const { document, ends_on: endsOn, message, contract_file_id: file, ...rest } = values;
  return {
    ...rest,
    ends_on: endsOn === '' ? null : endsOn,
    message: message === '' ? null : message,
    contract_file_id: document === 'own' ? file : null,
  };
}

function MissingFileHint(): JSX.Element {
  return (
    <p className="text-sm">
      Si va a adjuntar un PDF y aún no aparece, cargue el documento desde{' '}
      <Link className="underline" href="/app/archivos" target="_blank" rel="noreferrer">
        Archivos
      </Link>{' '}
      y espere a que termine el análisis.
    </p>
  );
}

interface HiringData {
  readonly candidate: Candidate;
  readonly onDone: () => void;
  readonly positions: readonly HrRef[];
  readonly signers: readonly CompanySignerOption[];
  readonly files: FileListResponse['data'];
}

function HiringBodyForm({ candidate, onDone, positions, signers, files }: HiringData): JSX.Element {
  const api = useApiClient();
  const router = useRouter();
  const [key] = useState(() => crypto.randomUUID());
  const bands = useCatalog(SALARY_BANDS).data?.items ?? [];
  return (
    <HrForm
      fields={hiringFields(positions, signers, files, bands)}
      schema={hireCandidateSchema}
      prepare={hiringBody}
      run={async (body, csrfToken) => {
        const result = await api.post(`/v1/hr/candidates/${candidate.id}/actions/prepare-hiring`, {
          body,
          csrfToken,
          schema: hrCreatedResponseSchema,
          version: candidate.version,
          idempotencyKey: key,
        });
        router.push(`/app/talento-y-sst/colaboradores/${result.id}`);
      }}
      label="Preparar contrato"
      onDone={onDone}
    >
      <MissingFileHint />
    </HrForm>
  );
}

function HiringForm({
  candidate,
  onDone,
}: {
  readonly candidate: Candidate;
  readonly onDone: () => void;
}): JSX.Element {
  const positions = useHrQuery('/v1/hr/vacancies/positions', hrPositionListResponseSchema);
  const signers = useHrQuery('/v1/hr/employees/company-signers', companySignerListResponseSchema);
  const files = useFiles();
  return (
    <QueryState query={positions} loadingLabel="Cargando cargos">
      {({ data: availablePositions }) => (
        <QueryState query={signers} loadingLabel="Cargando firmantes">
          {({ data: availableSigners }) => (
            <QueryState query={files} loadingLabel="Cargando archivos">
              {({ data: availableFiles }) => (
                <HiringBodyForm
                  candidate={candidate}
                  onDone={onDone}
                  positions={availablePositions}
                  signers={availableSigners}
                  files={availableFiles}
                />
              )}
            </QueryState>
          )}
        </QueryState>
      )}
    </QueryState>
  );
}
