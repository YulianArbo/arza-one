import type { PermissionCode, RecordSection } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import {
  SESSION,
  json,
  mockApi,
  noContent,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { openRecordTab } from '../../test-support/hr-fixtures';
import { permissionsOf } from '../../test-support/party-fixtures';
import { EmployeePanel } from './employee-panel';
import { EMPLOYEE_ID, employeeDetail } from './hr-fixtures';
import { monthsText } from './record-studies';

// Pestañas de la ficha (B52): lo que ve cada permiso y el guardado de la sección completa con su
// versión.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
const HR: readonly PermissionCode[] = ['hr.employee.read', 'hr.employee.manage', 'hr.file.read'];
const ID = '01999a00-0000-7000-8000-0000000fd501';
const FILE = '01999a00-0000-7000-8000-0000000fd502';
const VERIFIER = { id: ID, name: 'Líder de Talento' };

const PERSONAL = {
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
const STUDY = {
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
const PENDING = {
  status: 'pending',
  entity: null,
  affiliated_on: null,
  coverage_starts_on: null,
  justification: null,
  support_file_id: null,
};
const SOCIAL = {
  health: {
    ...PENDING,
    status: 'affiliated',
    entity: 'SUB1',
    affiliated_on: '2026-01-01',
    special_regime: null,
  },
  pension: { ...PENDING, pensioner: false },
  risk: { ...PENDING, risk_class: null, late_justification: null },
  family: PENDING,
  severance: PENDING,
  voluntary_plan: null,
};

function catalog(key: string, code: string, label: string, regime?: string) {
  const details = regime === undefined ? null : { regime };
  const item = { id: ID, code, label, sort_order: 1, is_active: true, details, version: 1 };
  const source = { source: 'Fuente ficticia', source_date: '2026-04-28' };
  return () => json({ key, name: key, description: '', item_count: 1, ...source, items: [item] });
}

const CATALOGS = {
  'GET /v1/catalogs/hr_health_insurers': catalog('eps', 'SUB1', 'EPS ficticia', 'Subsidiado'),
  'GET /v1/catalogs/hr_pension_funds': catalog('pension', 'P1', 'Fondo ficticio'),
  'GET /v1/catalogs/hr_occupational_risk_insurers': catalog('arl', 'A1', 'ARL ficticia'),
  'GET /v1/catalogs/hr_family_compensation_funds': catalog('caja', 'C1', 'Caja ficticia'),
  'GET /v1/catalogs/hr_severance_funds': catalog('cesantias', 'S1', 'Cesantías ficticias'),
  'GET /v1/catalogs/hr_voluntary_health_plans': catalog('plan', 'V1', 'Plan ficticio'),
};

function serve(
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

const saved = (sent: readonly SentRequest[]) => sent.find(({ method }) => method === 'PUT');

it('muestra los datos personales y agrega un beneficiario a la sección completa', async () => {
  const types = catalog('identification_types', 'CC', 'Cédula de ciudadanía');
  const sent = serve(HR, {}, { 'GET /v1/catalogs/identification_types': types });
  expect(await screen.findByText('Barranquilla, Atlántico')).toBeInTheDocument();
  expect(screen.getByText('30/04/1991')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Agregar beneficiario' }));
  const dialog = await screen.findByRole('dialog');
  const field = (label: string) => within(dialog).getByLabelText(label);
  await userEvent.type(field('Nombre completo'), 'Luis Ficticio');
  await userEvent.selectOptions(field('Parentesco'), 'spouse');
  await within(dialog).findByRole('option', { name: 'Cédula de ciudadanía' });
  await userEvent.selectOptions(field('Tipo de documento'), 'CC');
  await userEvent.type(field('Número de documento'), '100200300');
  await userEvent.type(field('Fecha de nacimiento'), '1990-01-01');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar beneficiario' }));
  await vi.waitFor(() => {
    expect(saved(sent)?.body).toMatchObject({
      change: {
        section: 'personal',
        data: { birth_date: '1991-04-30', beneficiaries: [{ name: 'Luis Ficticio' }] },
      },
    });
  });
  expect(saved(sent)?.headers['If-Match']).toBe('"4"');
});

it('verifica un estudio y al editarlo conserva su soporte', async () => {
  const verify = `${PATH}/record/studies/${ID}/actions/verify`;
  const studies = { section: 'studies', version: 2, data: [STUDY] };
  const sent = serve(HR, { studies }, { [`POST ${verify}`]: () => noContent() });
  await openRecordTab('Estudios y cursos');
  await userEvent.click(
    await screen.findByRole('button', { name: 'Marcar verificado: Técnico ficticio' }),
  );
  await vi.waitFor(() => {
    expect(sent.find(({ path }) => path === verify)?.headers['If-Match']).toBe('"2"');
  });
  await userEvent.click(screen.getByRole('button', { name: 'Editar Técnico ficticio' }));
  const dialog = await screen.findByRole('dialog');
  const title = within(dialog).getByLabelText('Título o nombre del curso');
  await userEvent.clear(title);
  await userEvent.type(title, 'Técnico corregido');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar estudio' }));
  await vi.waitFor(() => {
    expect(saved(sent)?.body).toEqual({
      change: {
        section: 'studies',
        data: [
          {
            id: ID,
            level: 'technical',
            title: 'Técnico corregido',
            institution: 'Instituto ficticio',
            finished_on: '2015-12-01',
            hours: null,
            support_file_id: FILE,
          },
        ],
      },
    });
  });
});

it('muestra la experiencia total y quién verificó', async () => {
  const job = {
    id: ID,
    company: 'Empresa ficticia',
    position: 'Auxiliar',
    starts_on: '2018-01-01',
    ends_on: null,
    support_file_id: FILE,
    verification: 'verified',
    verified_by: VERIFIER,
    verified_on: '2026-12-01',
  };
  serve(HR, { experience: { section: 'experience', version: 1, data: [job], total_months: 27 } });
  await openRecordTab('Experiencia');
  expect(await screen.findByText(/2 años y 3 meses/u)).toBeInTheDocument();
  expect(screen.getByText('Verificado por Líder de Talento el 01/12/2026')).toBeInTheDocument();
  expect([0, 1, 12, 25].map(monthsText)).toEqual(['0 meses', '1 mes', '1 año', '2 años y 1 mes']);
});

it('avisa la EPS del subsidiado, la ARL tardía y guarda el subsistema sin tocar los demás', async () => {
  const record = {
    section: 'social_security',
    version: 3,
    data: SOCIAL,
    risk_problem: 'Registre la afiliación a la ARL.',
  };
  const sent = serve(HR, { social_security: record }, CATALOGS);
  await openRecordTab('Seguridad social');
  expect(await screen.findByText(/está en movilidad/u)).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Registre la afiliación a la ARL.');
  await userEvent.click(screen.getByRole('button', { name: 'Editar Riesgos laborales (ARL)' }));
  const dialog = await screen.findByRole('dialog');
  const field = (label: string) => within(dialog).getByLabelText(label);
  await userEvent.selectOptions(field('Estado'), 'affiliated');
  await userEvent.selectOptions(field('Entidad'), 'A1');
  await userEvent.type(field('Fecha de afiliación'), '2026-11-30');
  await userEvent.selectOptions(field('Clase de riesgo'), 'II');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar afiliación' }));
  await vi.waitFor(() => {
    expect(saved(sent)?.body).toMatchObject({
      change: {
        section: 'social_security',
        data: {
          health: { entity: 'SUB1' },
          risk: { status: 'affiliated', entity: 'A1', risk_class: 'II' },
        },
      },
    });
  });
});

it('registra una consulta de antecedentes con quién la hizo', async () => {
  const check = {
    id: ID,
    source: 'police',
    checked_on: '2026-12-01',
    result: 'clear',
    note: null,
    checked_by: VERIFIER,
  };
  const data = { references: [], background: [check] };
  serve(HR, { references: { section: 'references', version: 1, data } });
  await openRecordTab('Referencias');
  expect(await screen.findByText('Verificado el 01/12/2026 por Líder de Talento')).toBeVisible();
  expect(screen.getByText('Policía Nacional')).toBeInTheDocument();
});

it('sin permisos restringidos no pide referencias, salud ni consultas', async () => {
  const sent = serve(['hr.employee.read'], {});
  expect(await screen.findByText('Barranquilla, Atlántico')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Editar datos personales' })).toBeNull();
  await openRecordTab('Referencias');
  expect(await screen.findByText(/no tiene el permiso/iu)).toBeInTheDocument();
  await openRecordTab('Salud');
  expect(await screen.findByText('Información restringida.')).toBeInTheDocument();
  await openRecordTab('Registro de consultas');
  expect(sent.some(({ path }) => /references|access-log/u.test(path))).toBe(false);
});

it('muestra quién consultó la ficha y trae las consultas anteriores', async () => {
  const entry = {
    id: ID,
    occurred_at: '2026-12-22T15:00:00.000Z',
    person: 'Líder de Talento',
    section: 'Referencias',
  };
  const sent = serve(
    HR,
    {},
    {
      [`GET ${PATH}/access-log`]: ({ search }: SentRequest) =>
        json(
          search === ''
            ? { data: [entry], next_cursor: 'siguiente' }
            : { data: [{ ...entry, id: FILE, section: 'Contrato y otrosíes' }], next_cursor: null },
        ),
    },
  );
  await openRecordTab('Registro de consultas');
  expect(await screen.findByText('Líder de Talento')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ver consultas anteriores' }));
  expect(await screen.findByText(/· Contrato y otrosíes/u)).toBeInTheDocument();
  expect(sent.some(({ search }) => search === '?cursor=siguiente')).toBe(true);
});
