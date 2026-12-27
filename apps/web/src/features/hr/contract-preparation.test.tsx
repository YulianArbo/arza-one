import type { ContractPreparation, EmployeeDetail, PermissionCode } from '@arza/contracts';
import { fireEvent, screen, within } from '@testing-library/react';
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

// Contrato con el formato oficial en la ficha (B52, etapa 4): las condiciones, lo que falta, el PDF
// para revisar y el envío a firma. Datos ficticios.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
const HR: readonly PermissionCode[] = [
  'hr.employee.read',
  'hr.employee.manage',
  'hr.file.read',
  'doc.document.create',
];
const TERMS = {
  type: 'indefinite',
  workplace: 'Oficina ficticia',
  schedule: 'Lunes a viernes',
  pay_frequency: 'monthly',
  integral_salary: false,
  transport_aid: true,
  work_clothing: false,
  trust_position: false,
  functions: 'Probar la plataforma con datos ficticios.',
} as const;

function preparing(
  preparation: Partial<ContractPreparation>,
  contract: Partial<NonNullable<EmployeeDetail['contract']>> = {},
): EmployeeDetail {
  return employeeDetail({
    contract: {
      status: 'preparing',
      envelope_code: null,
      sign_by: null,
      signed_on: null,
      document_available: false,
      ...contract,
      preparation: {
        format_code: 'CT-GTH-001',
        format_ready: true,
        terms: null,
        missing: [],
        document: 'none',
        ...preparation,
      },
    },
  });
}

function serve(record: EmployeeDetail): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(HR)),
    [`GET ${PATH}/change-requests`]: () => json({ data: [] }),
    [`GET ${PATH}/certificates`]: () => json({ data: [] }),
    [`GET ${PATH}/contract/amendments`]: () => json({ data: [] }),
    [`GET ${PATH}`]: () => json(record),
    [`PUT ${PATH}/contract/terms`]: () => noContent(),
    [`POST ${PATH}/contract/actions/generate`]: () => noContent(),
    [`POST ${PATH}/contract/actions/send`]: () => noContent(),
  });
}

async function show(): Promise<void> {
  renderWithApi(
    <Screen>
      <EmployeePanel id={EMPLOYEE_ID} />
    </Screen>,
  );
  await openRecordTab('Contrato y otrosíes');
}

function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find(({ method, path }) => method !== 'GET' && path.endsWith(ending));
}

async function openDialog(name: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog');
}

function write(dialog: HTMLElement, label: string, value: string): void {
  fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

it('dice lo que falta y no deja generar todavía', async () => {
  serve(preparing({ format_ready: false, missing: ['EPS (Seguridad social)'] }));
  await show();
  expect(await screen.findByText(/Calidad debe publicar el formato CT-GTH-001/u)).toBeVisible();
  expect(screen.getByText('EPS (Seguridad social)')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Generar contrato' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Revisar y enviar a firma' })).toBeNull();
});

it('no guarda condiciones incompletas y las envía con sus respuestas de sí o no', async () => {
  const sent = serve(preparing({}));
  await show();
  const dialog = await openDialog('Escribir condiciones');
  const save = within(dialog).getByRole('button', { name: 'Guardar condiciones' });
  await userEvent.click(save);
  expect(await within(dialog).findByRole('link', { name: /Lugar de trabajo/u })).toBeVisible();
  expect(sentTo(sent, '/contract/terms')).toBeUndefined();
  write(dialog, 'Lugar de trabajo', TERMS.workplace);
  write(dialog, 'Horario acordado', TERMS.schedule);
  write(dialog, '¿Auxilio de transporte o de conectividad?', 'yes');
  write(dialog, 'Funciones principales', TERMS.functions);
  await userEvent.click(save);
  await vi.waitFor(() => {
    expect(sentTo(sent, '/contract/terms')?.body).toEqual({ terms: TERMS });
  });
});

it('con las condiciones listas genera el PDF', async () => {
  const sent = serve(preparing({ terms: TERMS }));
  await show();
  await userEvent.click(await screen.findByRole('button', { name: 'Generar contrato' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/contract/actions/generate')).toBeDefined();
  });
});

it('solo sale a firma cuando la persona confirma que revisó el PDF', async () => {
  const sent = serve(preparing({ terms: TERMS, document: 'ready' }, { document_available: true }));
  await show();
  const dialog = await openDialog('Revisar y enviar a firma');
  const send = within(dialog).getByRole('button', { name: 'Enviar a firma' });
  await userEvent.click(send);
  expect(sentTo(sent, '/contract/actions/send')).toBeUndefined();
  write(dialog, '¿Abrió el PDF y revisó sus datos?', 'yes');
  await userEvent.click(send);
  await vi.waitFor(() => {
    expect(sentTo(sent, '/contract/actions/send')?.body).toEqual({ reviewed: true });
  });
});

const APPRENTICE = {
  'Lugar de trabajo': 'Oficina ficticia',
  'Horario acordado': 'Lunes a viernes',
  'Centro de formación': 'Centro ficticio',
  Programa: 'Programa ficticio',
  Nivel: 'technician',
  'Modalidad de formación': 'traditional',
  'Ficha o código de matrícula': '0000',
  'Inicio de la etapa lectiva': '2026-12-01',
  'Fin de la etapa lectiva': '2027-02-28',
  'Inicio de la etapa práctica': '2027-03-01',
  'Fin de la etapa práctica': '2027-07-31',
  'Horas semanales': '30',
  'Tutor en la empresa': 'Tutora Ficticia',
  'Cargo del tutor': 'Líder',
  'Área de práctica': 'Desarrollo',
};

it('el aprendiz menor de edad pide a su representante y la autorización en PDF', async () => {
  const contract = { type: 'apprenticeship', ends_on: '2027-05-31' } as const;
  const sent = serve(preparing({ format_code: 'CT-GTH-003' }, contract));
  await show();
  const dialog = await openDialog('Escribir condiciones');
  for (const [label, value] of Object.entries(APPRENTICE)) write(dialog, label, value);
  expect(within(dialog).queryByLabelText('Representante legal')).toBeNull();
  const save = within(dialog).getByRole('button', { name: 'Guardar condiciones' });
  await userEvent.click(save);
  expect(
    await within(dialog).findByRole('link', { name: /a más tardar, con el contrato/u }),
  ).toBeVisible();
  write(dialog, 'Fin de la etapa práctica', '2027-05-31');
  write(dialog, '¿El aprendiz tiene entre 15 y 17 años?', 'yes');
  expect(within(dialog).getByLabelText('Representante legal')).toBeVisible();
  await userEvent.click(save);
  expect(
    await within(dialog).findByRole('link', { name: /^Autorización del Inspector/u }),
  ).toBeVisible();
  expect(sentTo(sent, '/contract/terms')).toBeUndefined();
  write(dialog, '¿El aprendiz tiene entre 15 y 17 años?', 'no');
  await userEvent.click(save);
  await vi.waitFor(() => {
    expect(sentTo(sent, '/contract/terms')?.body).toMatchObject({
      terms: { type: 'apprenticeship', weekly_hours: 30, minor: null },
    });
  });
});
