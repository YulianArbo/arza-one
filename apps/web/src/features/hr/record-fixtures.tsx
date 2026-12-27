import type { PermissionCode, RecordSection } from '@arza/contracts';

import { Screen } from '../../test-support/core-fixtures';
import {
  SESSION,
  json,
  mockApi,
  noContent,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { EmployeePanel } from './employee-panel';
import { EMPLOYEE_ID, employeeDetail } from './hr-fixtures';

// Ficha ficticia (B52) con sus secciones, para las pruebas de lectura y de guardado.

export const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
export const HR: readonly PermissionCode[] = [
  'hr.employee.read',
  'hr.employee.manage',
  'hr.file.read',
];
export const ID = '01999a00-0000-7000-8000-0000000fd501';
export const FILE = '01999a00-0000-7000-8000-0000000fd502';
export const VERIFIER = { id: ID, name: 'Líder de Talento' };

export const PERSONAL = {
  section: 'personal',
  version: 4,
  identity: {
    id_type: 'CC',
    id_type_label: 'Cédula de ciudadanía',
    id_number: '1000000001',
    first_name: 'Ana',
    last_name: 'Prueba',
  },
  place: 'Barranquilla, Atlántico',
  data: {
    id_issued_on: '2010-05-04',
    id_issued_at: 'Barranquilla',
    birth_date: '1991-04-30',
    sex: 'F',
    nationality: 'Colombiana',
    address: 'Calle ficticia 1',
    municipality_code: '08001',
    personal_phone: '+57 300 000 0000',
    beneficiaries: [],
  },
  minors_hidden: false,
};
export const STUDY = {
  id: ID,
  level: 'technical',
  title: 'Técnico ficticio',
  institution: 'Instituto ficticio',
  finished_on: '2015-12-01',
  hours: null,
  support_file_id: FILE,
  verification: 'in_review',
  verified_by: null,
  verified_on: null,
};
export function catalog(key: string, code: string, label: string, regime?: string): () => Response {
  const details = regime === undefined ? null : { regime };
  const item = { id: ID, code, label, sort_order: 1, is_active: true, details, version: 1 };
  const source = { source: 'Fuente ficticia', source_date: '2026-04-28' };
  return () => json({ key, name: key, description: '', item_count: 1, ...source, items: [item] });
}

export function serve(
  permissions: readonly PermissionCode[],
  records: Partial<Record<RecordSection, object>>,
  extra: Parameters<typeof mockApi>[0] = {},
): SentRequest[] {
  const sections: Parameters<typeof mockApi>[0] = Object.fromEntries(
    Object.entries({ personal: PERSONAL, ...records }).map(([name, record]) => [
      `GET ${PATH}/record/${name}`,
      () => json({ record }),
    ]),
  );
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    [`GET ${PATH}`]: () => json(employeeDetail({ status: 'active' })),
    [`GET ${PATH}/change-requests`]: () => json({ data: [] }),
    [`PUT ${PATH}/record`]: () => noContent(),
    ...sections,
    ...extra,
  });
  renderWithApi(
    <Screen>
      <EmployeePanel id={EMPLOYEE_ID} />
    </Screen>,
  );
  return sent;
}

export function saved(sent: readonly SentRequest[]): SentRequest | undefined {
  return sent.find(({ method }) => method === 'PUT');
}
