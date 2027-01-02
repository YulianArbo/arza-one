import { mockApi, mockPermissions, type ApiRoutes } from './support/api-mock';
import {
  accessibilityViolations,
  checkOnPhone,
  expect,
  searchList,
  test,
  useTheme,
} from './support/fixtures';

// Pantallas de terceros de B13: accesibilidad WCAG 2.2 AA en modo claro y oscuro, la ficha con
// sus pestañas, el aviso del dígito del NIT y quien no tiene permiso.

const ORG = '01999a00-0000-7000-8000-00000000f001';
const USER = '01999a00-0000-7000-8000-00000000a099';

const SUMMARY = {
  id: ORG,
  kind: 'organization',
  name: 'Comercializadora Andina S.A.S.',
  id_type: 'NIT',
  id_number: '800197268',
  check_digit: 4,
  email: 'compras@andina.example',
  phone: null,
  city: 'Medellín',
  status: 'active',
  roles: ['customer'],
  version: 1,
};

const DETAIL = {
  ...SUMMARY,
  first_name: null,
  last_name: null,
  legal_name: SUMMARY.name,
  trade_name: null,
  address: null,
  status_reason: null,
  authorizations: [],
  role_history: [{ role: 'customer', since: '2026-01-15', is_active: true }],
  due_diligence: { state: 'pending', next_review_on: null },
  has_logo: false,
  created_at: '2026-01-15T14:00:00.000Z',
};

const REQUEST = {
  requested_by: { id: USER, display_name: 'Luis Mora' },
  requested_at: '2026-10-01T15:00:00.000Z',
  reviewed_by: null,
  reviewed_at: null,
  review_note: null,
};

const catalog = (key: string, code: string, label: string) => ({
  body: {
    key,
    name: key,
    description: null,
    item_count: 1,
    items: [{ id: USER, code, label, sort_order: 0, is_active: true, version: 1 }],
  },
});

const LOCATIONS = {
  '/v1/locations/municipalities': {
    body: {
      source: 'DANE',
      source_date: '2024-12-30',
      departments: [
        {
          code: '08',
          name: 'Atlántico',
          municipalities: [
            { code: '08001', name: 'Barranquilla' },
            { code: '08758', name: 'Soledad' },
          ],
        },
      ],
    },
  },
  '/v1/locations/municipalities/08001/neighborhoods': {
    body: {
      data: {
        source: 'Alcaldía de Barranquilla',
        source_date: '2021-12-30',
        division: 'Localidad',
        zones: [{ name: 'Riomar', neighborhoods: ['Villa Santos'] }],
      },
    },
  },
};

const PARTY_API: ApiRoutes = {
  '/v1/parties': { body: { data: [SUMMARY], next_cursor: null } },
  '/v1/parties/search': { body: { data: [] } },
  [`/v1/parties/${ORG}`]: { body: DETAIL },
  [`/v1/parties/${ORG}/contacts`]: { body: { data: [] } },
  [`/v1/parties/${ORG}/bank-accounts`]: {
    body: {
      data: [
        {
          id: USER,
          bank: 'BANCOLOMBIA',
          account_type: 'savings',
          number_masked: '•••• 6789',
          status: 'pending',
          replaces_id: null,
          ...REQUEST,
        },
      ],
    },
  },
  [`/v1/parties/${ORG}/due-diligence`]: {
    body: {
      data: [
        {
          id: USER,
          risk_level: 'low',
          summary: 'Revisión de RUT y listas.',
          status: 'pending',
          next_review_on: null,
          ...REQUEST,
        },
      ],
    },
  },
  [`/v1/parties/${ORG}/timeline`]: {
    body: {
      data: [
        {
          id: USER,
          occurred_at: '2026-10-01T15:00:00.000Z',
          actor_name: 'Luis Mora',
          action: 'party.create',
          entity_type: 'party',
          changes: {},
        },
      ],
      next_cursor: null,
    },
  },
  '/v1/catalogs/identification_types': catalog('identification_types', 'NIT', 'NIT'),
  '/v1/catalogs/personal_data_purposes': catalog(
    'personal_data_purposes',
    'COMMERCIAL',
    'Comercial',
  ),
  '/v1/catalogs/banks': catalog('banks', 'BANCOLOMBIA', 'Bancolombia'),
  '/v1/files': { body: { data: [] } },
  ...LOCATIONS,
  '/v1/parties/authorization-notices': {
    body: {
      data: [
        {
          id: USER,
          key: 'authorization_contact',
          label: 'Autorización de contactos',
          version_number: 1,
          title: 'Autorización de tratamiento de datos de contactos',
          body: 'Texto ficticio de la autorización para las pruebas en el navegador.',
          purposes: ['COMMERCIAL'],
          status: 'published',
          effective_from: '2026-10-01T13:00:00.000Z',
          created_at: '2026-09-30T13:00:00.000Z',
          version: 2,
        },
      ],
    },
  },
};

const PAGES = [
  { path: '/app/terceros', ready: 'Comercializadora Andina S.A.S.', tab: null, search: true },
  { path: '/app/terceros/nuevo', ready: 'Razón social', tab: null },
  { path: `/app/terceros/${ORG}`, ready: 'Desde el 15/01/2026', tab: null },
  { path: `/app/terceros/${ORG}`, ready: '•••• 6789', tab: 'Cuentas bancarias' },
  { path: `/app/terceros/${ORG}`, ready: 'Revisión de RUT y listas.', tab: 'Conocimiento' },
  { path: `/app/terceros/${ORG}`, ready: 'Registró un tercero', tab: 'Línea de tiempo' },
  { path: `/app/terceros/${ORG}`, ready: 'Sin adjuntos', tab: 'Comentarios y adjuntos' },
] as const;

for (const theme of ['light', 'dark'] as const) {
  test.describe(`terceros en modo ${theme === 'light' ? 'claro' : 'oscuro'}`, () => {
    // Con el servidor de pruebas recién encendido y cuatro pruebas a la vez, abrir una pantalla y
    // revisar su accesibilidad pasa de 30 s en un equipo con poca memoria. Más tiempo, mismas
    // comprobaciones.
    test.slow();
    for (const entry of PAGES) {
      const { path, ready, tab } = entry;
      test(`${path} ${tab ?? ''} no tiene violaciones de accesibilidad`, async ({
        page,
        consoleErrors,
      }) => {
        await useTheme(page, theme);
        await mockApi(page, PARTY_API);
        await page.goto(path);
        if ('search' in entry) {
          await searchList(page, 'Buscar por nombre, documento o correo', 'andina');
        }
        if (tab !== null) await page.getByRole('tab', { name: tab }).click();
        await expect(page.getByText(ready).first()).toBeVisible();
        expect(await accessibilityViolations(page)).toEqual([]);
        await checkOnPhone(page);
        expect(consoleErrors).toEqual([]);
      });
    }
  });
}

test.describe('registro de un tercero', () => {
  test('un NIT con el dígito equivocado no se envía', async ({ page }) => {
    await mockApi(page, PARTY_API);
    await page.goto('/app/terceros/nuevo');
    await page.getByLabel('Razón social').fill('Andina S.A.S.');
    await page.getByLabel('Número de documento').fill('800197268');
    await page.getByLabel('Dígito de verificación').fill('5');
    await page.getByRole('button', { name: 'Guardar' }).click();
    // Junto al campo y en el resumen de errores, que lleva hasta él.
    await expect(page.getByText('El dígito de verificación no corresponde a ese NIT')).toHaveCount(
      2,
    );
    await expect(page.getByRole('link', { name: /^Dígito de verificación:/ })).toBeVisible();
  });
});

test.describe('ubicación de un tercero', () => {
  test('el municipio, la localidad y el barrio se eligen con el teclado', async ({ page }) => {
    await mockApi(page, PARTY_API);
    await page.goto('/app/terceros/nuevo');
    const choose = async (label: string, text: string): Promise<void> => {
      await page.getByLabel(label).fill(text);
      await expect(page.getByRole('listbox').getByRole('option').first()).toBeVisible();
      await page.keyboard.press('Enter');
    };
    await choose('Departamento', 'atlantico');
    await choose('Municipio', 'barran');
    await choose('Barrio', 'villa');
    await expect(page.getByLabel('Localidad')).toHaveValue('Riomar');
    await expect(page.getByLabel('Barrio')).toHaveValue('Villa Santos');
    expect(await accessibilityViolations(page)).toEqual([]);
    await page.getByLabel('Vereda').fill('Las Nubes');
    await expect(page.getByLabel('Barrio')).toHaveValue('');
  });
});

test.describe('registro de una persona', () => {
  test('pide la autorización con la casilla sin marcar y es accesible', async ({ page }) => {
    await mockApi(page, PARTY_API);
    await page.goto('/app/terceros/nuevo');
    await page.getByLabel('Tipo de tercero').selectOption('person');
    await page
      .getByLabel('Texto de autorización')
      .selectOption({ label: 'Autorización de contactos (versión 1)' });
    await expect(page.getByRole('region', { name: /Texto de la autorización/ })).toBeVisible();
    await expect(page.getByLabel(/La persona autorizó el tratamiento/)).not.toBeChecked();
    expect(await accessibilityViolations(page)).toEqual([]);
    await page.getByRole('button', { name: 'Guardar' }).click();
    // Junto a la casilla y en el resumen de errores, que lleva hasta ella.
    await expect(page.getByText('Marque la casilla de autorización para continuar.')).toHaveCount(
      2,
    );
    await expect(page.getByRole('link', { name: /^Autorización:/ })).toHaveAttribute(
      'href',
      '#tercero-autorizacion-acepta',
    );
  });
});

test.describe('quien no maneja terceros', () => {
  test('un colaborador ve «Sin permiso» si escribe la dirección', async ({ page }) => {
    await mockPermissions(page, { roles: [], permissions: [] });
    await mockApi(page, PARTY_API);
    await page.goto('/app/terceros');
    await expect(page.getByText('No tiene acceso a esta sección')).toBeVisible();
  });
});
