import type { PermissionCode } from '@arza/contracts';
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, type SentRequest } from '../../test-support/fake-api';
import { EMPLOYEE_ID } from './hr-fixtures';
import { catalog, HR, PATH, serve } from './record-fixtures';

// Registro de consultas de la ficha (B52): la API lo escribe con cada petición. Esta lista se tomó
// antes del rediseño del 28/12/2026: abrir la ficha y cambiar de pestaña debe pedir exactamente lo
// mismo, ni una petición más ni una menos, y cada pestaña conserva su permiso.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const FUNDS = [
  'hr_family_compensation_funds',
  'hr_health_insurers',
  'hr_occupational_risk_insurers',
  'hr_pension_funds',
  'hr_severance_funds',
  'hr_voluntary_health_plans',
];
const CATALOGS = Object.fromEntries(
  [...FUNDS, 'identification_types'].map((key) => [
    `GET /v1/catalogs/${key}`,
    catalog(key, 'X1', 'Entidad ficticia'),
  ]),
);
const RECORDS = {
  studies: { section: 'studies', version: 1, data: [] },
  experience: { section: 'experience', version: 1, data: [], total_months: 0 },
  references: { section: 'references', version: 1, data: { references: [], background: [] } },
  social_security: { section: 'social_security', version: 1, data: null, risk_problem: null },
};
const LISTS = {
  'GET /v1/sites': () => json({ data: [] }),
  [`GET ${PATH}/certificates`]: () => json({ data: [] }),
  [`GET ${PATH}/positions`]: () => json({ data: [], review: null }),
  [`GET ${PATH}/contract/amendments`]: () => json({ data: [] }),
  [`GET ${PATH}/access-log`]: () => json({ data: [], next_cursor: null }),
};

const TABS = [
  'Datos personales',
  'Estudios y cursos',
  'Experiencia',
  'Referencias',
  'Seguridad social',
  'Contrato y otrosíes',
  'Salud',
  'Documentos',
  'Registro de consultas',
];
const SESSION = ['GET /v1/auth/session', 'GET /v1/me/permissions'];

/** Con todos los permisos de Talento Humano: lo que pide cada pestaña al abrirse. */
const EXPECTED: Readonly<Record<string, readonly string[]>> = {
  'Datos personales': [
    `GET ${PATH}`,
    `GET ${PATH}/change-requests`,
    `GET ${PATH}/record/personal`,
    // Mientras llegan los permisos se pinta lo que ve cada quien de sí mismo.
    `GET ${PATH}/contract/amendments`,
    `GET ${PATH}/positions`,
    ...SESSION,
    'GET /v1/catalogs/identification_types',
    'GET /v1/sites',
  ],
  'Estudios y cursos': [`GET ${PATH}/record/studies`],
  Experiencia: [`GET ${PATH}/record/experience`],
  Referencias: [`GET ${PATH}/record/references`],
  'Seguridad social': [
    `GET ${PATH}/record/social_security`,
    ...FUNDS.map((key) => `GET /v1/catalogs/${key}`),
  ],
  'Contrato y otrosíes': [
    `GET ${PATH}/certificates`,
    `GET ${PATH}/contract/amendments`,
    `GET ${PATH}/positions`,
    `GET ${PATH}?view=contract`,
  ],
  Salud: [],
  Documentos: [`GET ${PATH}?view=documents`],
  'Registro de consultas': [`GET ${PATH}/access-log`],
};

/** Lo que ya no se pide sin la gestión ni la historia laboral. */
const RESTRICTED = /change-requests|certificates|references|access-log|\/v1\/sites/u;

/** Todas las peticiones, también las repetidas: cada una es una consulta registrada. */
const named = (sent: readonly SentRequest[]) =>
  sent.map(({ method, path, search }) => `${method} ${path}${search}`).sort();

/** Abre las nueve pestañas en orden y anota lo que pidió cada una. */
async function requestsByTab(permissions: readonly PermissionCode[]) {
  const sent = serve(permissions, RECORDS, { ...CATALOGS, ...LISTS });
  const seen: Record<string, readonly string[]> = {};
  let from = 0;
  for (const name of TABS) {
    await userEvent.click(await screen.findByRole('tab', { name: new RegExp(`^${name}`, 'u') }));
    await waitFor(() => {
      expect(screen.queryAllByText(/^Cargando/u)).toHaveLength(0);
    });
    // Un respiro para lo que se pide después de pintar.
    await new Promise((resolve) => setTimeout(resolve, 50));
    seen[name] = named(sent.slice(from));
    from = sent.length;
  }
  return seen;
}

it('abrir la ficha y cada pestaña pide lo mismo que antes del rediseño', async () => {
  const seen = await requestsByTab(HR);
  for (const name of TABS) expect(seen[name], name).toEqual([...(EXPECTED[name] ?? [])].sort());
});

it('sin la historia laboral ni gestión, cada pestaña conserva su permiso', async () => {
  const seen = await requestsByTab(['hr.employee.read']);
  for (const name of TABS) {
    const allowed = (EXPECTED[name] ?? []).filter((request) => !RESTRICTED.test(request));
    expect(seen[name], name).toEqual(allowed.sort());
  }
});
