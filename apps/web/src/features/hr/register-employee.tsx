'use client';

import {
  CONTRACT_TYPES,
  hrPositionListResponseSchema,
  linkableAccountListResponseSchema,
  noticeListResponseSchema,
  registerEmployeeResponseSchema,
  registerEmployeeSchema,
  WORK_MODES,
  type CatalogItem,
  type FileListResponse,
  type HrRef,
  type LinkableAccount,
  type RegisterEmployee as RegisterEmployeeBody,
} from '@arza/contracts';
import { useRouter } from 'next/navigation';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { useFiles } from '../files/queries';
import { NewRecord } from '../finance/ledger-ui';
import { useCatalog } from '../organization/queries';
import { ConsentFields } from '../privacy/consent-fields';
import { consentBody, EMPTY_CONSENT, type ConsentValues } from '../privacy/consent-values';
import { usePermissions } from '../session/permissions';
import { HrForm, type HrField } from './hr-form';
import { useHrQuery } from './hr-queries';

// Ficha del personal que ya trabajaba al llegar la plataforma (B51, E1, decisión 2): sin selección
// ni firma electrónica. El contrato vigente queda registrado, con su PDF si se adjunta. La cuenta se
// vincula a una interna sin ficha o se crea con invitación.

const SALARY_BANDS = 'hr_salary_bands';

export function RegisterEmployee(): JSX.Element | null {
  const { can } = usePermissions();
  return (
    <NewRecord
      allowed={can('hr.employee.manage')}
      variant="outline"
      label="Registrar colaborador actual"
      title="Registrar colaborador actual"
      description="Para quien ya trabaja en la empresa: no pasa por selección ni por la firma electrónica."
    >
      {(close) => <RegisterEmployeeData onDone={close} />}
    </NewRecord>
  );
}

function RegisterEmployeeData({ onDone }: { readonly onDone: () => void }): JSX.Element {
  const positions = useHrQuery('/v1/hr/vacancies/positions', hrPositionListResponseSchema);
  const accounts = useHrQuery('/v1/hr/linkable-accounts', linkableAccountListResponseSchema);
  const notices = useHrQuery('/v1/hr/employee-authorization-notices', noticeListResponseSchema);
  const files = useFiles();
  return (
    <QueryState query={positions} loadingLabel="Cargando cargos">
      {({ data: positionList }) => (
        <QueryState query={accounts} loadingLabel="Cargando cuentas">
          {({ data: accountList }) => (
            <QueryState query={notices} loadingLabel="Cargando autorización">
              {({ data: noticeList }) => (
                <QueryState query={files} loadingLabel="Cargando archivos">
                  {({ data: fileList }) => (
                    <RegisterEmployeeForm
                      positions={positionList}
                      accounts={accountList}
                      notices={noticeList}
                      files={fileList}
                      onDone={onDone}
                    />
                  )}
                </QueryState>
              )}
            </QueryState>
          )}
        </QueryState>
      )}
    </QueryState>
  );
}

function personFields(): readonly HrField[] {
  return [
    { key: 'first_name', label: 'Nombres' },
    { key: 'last_name', label: 'Apellidos' },
    {
      key: 'id_type',
      label: 'Código del tipo de documento',
      help: 'CC es cédula de ciudadanía; CE, cédula de extranjería; PPT, permiso por protección temporal.',
      value: 'CC',
    },
    { key: 'id_number', label: 'Número de documento' },
    { key: 'email', label: 'Correo personal', type: 'email' },
    { key: 'phone', label: 'Teléfono', required: false },
  ];
}

function salaryFields(
  bands: readonly CatalogItem[],
  files: FileListResponse['data'],
): readonly HrField[] {
  return [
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
    {
      key: 'contract_file_id',
      label: 'PDF del contrato vigente (opcional)',
      options: files
        .filter((item) => item.status === 'available' && item.mime_type === 'application/pdf')
        .map(({ id, file_name }) => ({ value: id, label: file_name })),
    },
  ];
}

function employmentFields(positions: readonly HrRef[]): readonly HrField[] {
  return [
    {
      key: 'position_id',
      label: 'Cargo principal',
      options: positions.map(({ id, name }) => ({ value: id, label: name })),
    },
    {
      key: 'hire_date',
      label: 'Fecha de ingreso a la empresa',
      help: 'El día en que la persona empezó a trabajar, aunque haya sido antes de usar la plataforma.',
      type: 'date',
    },
    {
      key: 'contract_type',
      label: 'Tipo de contrato',
      options: Object.entries(CONTRACT_TYPES).map(([value, label]) => ({ value, label })),
    },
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
    {
      key: 'work_mode',
      label: 'Modalidad',
      options: Object.entries(WORK_MODES).map(([value, label]) => ({ value, label })),
    },
  ];
}

function accountFields(accounts: readonly LinkableAccount[]): readonly HrField[] {
  return [
    {
      key: 'user_id',
      label: 'Cuenta existente (déjela vacía para invitar)',
      options: accounts.map(({ id, name, email, account_number, inactive }) => ({
        value: id,
        label: `${name} · ${email}${account_number === null ? '' : ` · ${account_number}`}${
          inactive ? ' · inactiva: vuelve invitada y sin roles' : ''
        }`,
      })),
    },
    {
      key: 'work_email',
      label: 'Correo de trabajo para la invitación',
      required: false,
      type: 'email',
    },
  ];
}

function orNull(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value;
}

/** Con una cuenta elegida se vincula; si no, se invita con el correo de trabajo. */
function registrationBody(values: Record<string, string>, consent: ConsentValues) {
  const userId = orNull(values['user_id']);
  return {
    person: {
      first_name: values['first_name'],
      last_name: values['last_name'],
      id_type: values['id_type'],
      id_number: values['id_number'],
      email: values['email'],
      phone: orNull(values['phone']),
    },
    consent: consentBody(consent),
    position_id: values['position_id'],
    hire_date: values['hire_date'],
    contract_type: values['contract_type'],
    ends_on: orNull(values['ends_on']),
    work_mode: values['work_mode'],
    salary_band: values['salary_band'],
    salary: values['salary'],
    contract_file_id: orNull(values['contract_file_id']),
    account:
      userId === null
        ? { mode: 'invite', work_email: values['work_email'] }
        : { mode: 'link', user_id: userId },
  };
}

/** Registra con la llave de la operación y abre la ficha nueva. */
function useRegister(): (body: RegisterEmployeeBody, csrfToken: string) => Promise<void> {
  const api = useApiClient();
  const router = useRouter();
  const [key] = useState(() => crypto.randomUUID());
  return async (body, csrfToken) => {
    const result = await api.post('/v1/hr/employees', {
      body,
      csrfToken,
      schema: registerEmployeeResponseSchema,
      idempotencyKey: key,
    });
    router.push(`/app/talento-y-sst/colaboradores/${result.id}`);
  };
}

function RegisterEmployeeForm(props: {
  readonly positions: readonly HrRef[];
  readonly accounts: readonly LinkableAccount[];
  readonly notices: Parameters<typeof ConsentFields>[0]['notices'];
  readonly files: FileListResponse['data'];
  readonly onDone: () => void;
}): JSX.Element {
  const register = useRegister();
  const [consent, setConsent] = useState<ConsentValues>(EMPTY_CONSENT);
  const bands = useCatalog(SALARY_BANDS).data?.items ?? [];
  return (
    <HrForm
      fields={[
        ...personFields(),
        ...employmentFields(props.positions),
        ...salaryFields(bands, props.files),
        ...accountFields(props.accounts),
      ]}
      schema={registerEmployeeSchema}
      prepare={(values) => registrationBody(values, consent)}
      run={register}
      label="Registrar colaborador"
      onDone={props.onDone}
    >
      <ConsentFields
        notices={props.notices}
        values={consent}
        errors={{}}
        onChange={setConsent}
        idPrefix="hr-employee-consent"
      />
    </HrForm>
  );
}
