import type { DisciplinaryMemo, PermissionCode } from '@arza/contracts';

import { B36_ID, disciplinaryCaseOf } from '../features/hr/hr-b36-fixtures';
import { Screen } from './core-fixtures';
import { SESSION, json, mockApi, renderWithApi, type SentRequest } from './fake-api';
import { permissionsOf } from './party-fixtures';

export const DECIDED = disciplinaryCaseOf({
  status: 'decided',
  decision: 'suspension',
  decided_on: '2026-12-10',
  suspension_days: 3,
  suspension_starts_on: '2026-12-21',
  reasoning: 'Los retrasos quedaron probados.',
  documents: ['citation', 'decision'],
  appeal_until: '2099-12-31',
  version: 6,
});

export const MEMO: DisciplinaryMemo = {
  id: B36_ID(70),
  code: 'MEM-2026-0001',
  employee: { id: B36_ID(1), name: 'Ana Prueba' },
  issued_on: '2026-12-10',
  read_on: null,
  replied_on: null,
  pdf_ready: true,
  version: 2,
  subject: 'Registro semanal de horas',
  body: 'Registre sus horas cada viernes.',
  reply: null,
};

export function serve(codes: readonly PermissionCode[], routes: object): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf([...codes])),
    ...routes,
  });
}

export function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find((request) => request.method !== 'GET' && request.path.endsWith(ending));
}

export function show(element: React.ReactNode): void {
  renderWithApi(<Screen>{element}</Screen>);
}

export const ANA_EMPLOYEE = {
  id: B36_ID(1),
  name: 'Ana Prueba',
  position: { id: B36_ID(3), name: 'Analista' },
  hire_date: '2025-11-19',
  contract_type: 'indefinite',
  work_mode: 'on_site',
  status: 'active',
  origin: 'hiring',
  user_id: B36_ID(1),
  candidate_id: null,
  has_photo: false,
  site: null,
  version: 2,
};
