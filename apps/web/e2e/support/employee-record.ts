import {
  FILE_ITEM_PLACES,
  FILE_ITEMS,
  type ContractAmendment,
  type EmployeeDetail,
  type FileEntry,
  type FileItem,
} from '@arza/contracts';
import type { Page } from '@playwright/test';

import { mockApi } from './api-mock';
import { ID, LEADER } from './employee-record-ids';
import { RECORDS } from './employee-record-sections';

// Ficha ficticia con las nueve pestañas llenas, para revisar su aspecto y su accesibilidad.

const EMPLOYEE = '01999a00-0000-7000-8000-0000000fd101';
export const EMPLOYEE_URL = `/app/talento-y-sst/colaboradores/${EMPLOYEE}`;
const PATH = `/v1/hr/employees/${EMPLOYEE}`;

const REVIEW: readonly FileItem[] = ['resume'];
const PENDING: readonly FileItem[] = ['rut', 'id_document'];

function statusOf(item: FileItem): FileEntry['status'] {
  if (REVIEW.includes(item)) return 'in_review';
  if (PENDING.includes(item)) return 'pending';
  return FILE_ITEM_PLACES[item].number === 19 ? 'not_applicable' : 'received';
}

const FILE: FileEntry[] = (Object.keys(FILE_ITEMS) as FileItem[]).map((item) => {
  const status = statusOf(item);
  return {
    item,
    number: FILE_ITEM_PLACES[item].number,
    section: FILE_ITEM_PLACES[item].section,
    label: FILE_ITEMS[item],
    status,
    has_support: status === 'received' || status === 'in_review',
    note: status === 'not_applicable' ? 'Sin beneficiarios que acreditar' : null,
    rejection_reason: null,
    default_source: null,
    expires_on: null,
    editable: true,
    version: 1,
  };
});

const DETAIL: EmployeeDetail = {
  employee: {
    id: EMPLOYEE,
    name: 'Ana Prueba Ficticia',
    position: { id: ID(2), name: 'Coordinadora de proyectos' },
    hire_date: '2026-02-02',
    contract_type: 'indefinite',
    work_mode: 'on_site',
    status: 'active',
    origin: 'hiring',
    user_id: ID(3),
    candidate_id: null,
    has_photo: false,
    site: null,
    version: 2,
  },
  document: 'CC 1000000001',
  area: 'Operación',
  pending_sections: ['studies', 'social_security'],
  email: 'ana.prueba@ejemplo.test',
  contract: {
    id: ID(4),
    record_code: null,
    envelope_code: 'FE-2026-0007',
    type: 'indefinite',
    starts_on: '2026-02-02',
    ends_on: null,
    salary_band: 'BANDA_2',
    salary_band_label: 'Banda 2',
    salary: '3500000.00',
    status: 'signed',
    signers: [],
    sign_by: '2026-02-01',
    signed_on: '2026-01-30',
    closed_reason: null,
    my_turn: false,
    document_available: true,
    evidence_available: true,
    pending_before_signing: [],
    preparation: null,
    version: 2,
  },
  file: FILE,
  file_result: {
    total: 19,
    received: 15,
    missing: 3,
    not_applicable: 1,
    conforming: false,
    verified_by: LEADER,
    verified_on: '2026-12-05',
  },
  onboarding: [
    {
      id: ID(5),
      employee: { id: EMPLOYEE, name: 'Ana Prueba Ficticia' },
      kind: 'induction',
      title: 'Inducción en seguridad y salud en el trabajo',
      responsible: LEADER,
      due_on: '2026-02-09',
      done_on: null,
      note: null,
      support_required: true,
      has_support: false,
      version: 1,
    },
  ],
};

const AMENDMENT: ContractAmendment = {
  id: ID(20),
  code: 'OTR-2026-0009',
  envelope_code: 'FE-2026-0011',
  kind: 'work_mode',
  effective_on: '2026-08-01',
  new_terms: {
    ends_on: null,
    position: null,
    salary_band_label: null,
    salary: null,
    work_mode: 'telework',
  },
  previous_terms: {
    ends_on: null,
    position: null,
    salary_band_label: null,
    salary: null,
    work_mode: 'on_site',
  },
  status: 'applied',
  signers: [],
  sign_by: '2026-07-31',
  signed_on: '2026-07-28',
  applied_at: '2026-08-01T05:00:00.000Z',
  closed_reason: null,
  my_turn: false,
  document_available: true,
  evidence_available: true,
  preparation: null,
  version: 5,
};

const SST_SUMMARY = {
  risks: [],
  ppe: [
    {
      item: 'GUANTES',
      item_label: 'Guantes de protección',
      quantity: 2,
      renewal_months: 6,
      last_delivered_on: null,
      renew_on: null,
      state: 'pending',
    },
  ],
  induction: { due_on: '2026-02-09', done_on: null, has_support: false },
  medical: {
    kind: 'periodic',
    provider: 'IPS ficticia',
    last_exam_on: '2026-02-01',
    next_due_on: '2027-02-01',
    due_soon: false,
    concept: 'fit',
    restrictions: null,
  },
};

const CERTIFICATE = {
  id: ID(21),
  include_salary: false,
  status: 'issued',
  pdf_status: 'ready',
  code: 'CER-2026-0001',
  origin: 'request',
  addressee: 'Entidad ficticia',
  past: false,
  delivery: 'account',
  mailed_at: null,
  created_at: '2026-10-05T15:00:00.000Z',
  version: 2,
};

const POSITION = {
  id: ID(22),
  position: { id: ID(2), name: 'Coordinadora de proyectos' },
  kind: 'primary',
  starts_on: '2026-02-02',
  ends_on: null,
  reason: 'Ingreso',
  end_reason: null,
  current: true,
  version: 1,
};

export async function mockEmployeeRecord(page: Page): Promise<void> {
  const records = Object.entries(RECORDS).map(([section, record]) => [
    `${PATH}/record/${section}`,
    { body: { record } },
  ]);
  await mockApi(page, {
    [PATH]: { body: DETAIL },
    [`${PATH}/change-requests`]: { body: { data: [] } },
    [`${PATH}/certificates`]: { body: { data: [CERTIFICATE] } },
    [`${PATH}/positions`]: { body: { data: [POSITION], review: null } },
    [`${PATH}/contract/amendments`]: { body: { data: [AMENDMENT] } },
    [`${PATH}/access-log`]: {
      body: {
        data: [
          {
            id: ID(23),
            occurred_at: '2026-12-22T15:00:00.000Z',
            person: 'Líder de Talento',
            section: 'Referencias',
          },
        ],
        next_cursor: null,
      },
    },
    [`/v1/sst/employees/${EMPLOYEE}/summary`]: { body: SST_SUMMARY },
    '/v1/sites': { body: { data: [] } },
    ...(Object.fromEntries(records) as Record<string, { body: unknown }>),
  });
}
