import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { PermissionCode } from '@arza/contracts';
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
import { permissionsOf } from '../../test-support/party-fixtures';
import { openRow } from '../../test-support/hr-fixtures';
import { FaultCatalog } from './discipline-faults';
import { B36_ID, FAULT, disciplinaryCaseOf } from './hr-b36-fixtures';
import { MyCitations } from './my-discipline';

// Proceso disciplinario en pantalla (B51, E6.1): Talento humano registra y edita las faltas del
// reglamento; el colaborador ve su citación, confirma que la recibió y envía sus descargos.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function serve(codes: readonly PermissionCode[], routes: object): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf([...codes])),
    ...routes,
  });
}

function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find((request) => request.method !== 'GET' && request.path.endsWith(ending));
}

async function openDialog(name: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog');
}

function showCatalog(): SentRequest[] {
  const sent = serve(['hr.disciplinary.manage'], {
    'GET /v1/hr/disciplinary-faults': () => json({ data: [FAULT] }),
    'POST /v1/hr/disciplinary-faults': () => json({ id: B36_ID(91) }, 201),
    [`PATCH /v1/hr/disciplinary-faults/${FAULT.id}`]: () => noContent(),
  });
  renderWithApi(
    <Screen>
      <FaultCatalog />
    </Screen>,
  );
  return sent;
}

it('registra una falta del reglamento con sus sanciones', async () => {
  const sent = showCatalog();
  await openRow(FAULT.article);
  expect(await screen.findByText('Sanciones: Llamado de atención, Suspensión')).toBeVisible();
  const dialog = await openDialog('Registrar falta');
  const field = (label: string) => within(dialog).getByLabelText(label);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar' }));
  expect(await within(dialog).findAllByText(/al menos una sanción/u)).not.toHaveLength(0);
  await userEvent.type(field('Artículo y numeral del reglamento'), 'Artículo 60, numeral 2');
  await userEvent.type(
    field('Texto de la falta, como lo dice el reglamento'),
    'Ausentarse del puesto sin permiso.',
  );
  await userEvent.selectOptions(field('Gravedad'), 'serious');
  await userEvent.click(field('Suspensión'));
  await userEvent.click(field('Terminación con justa causa'));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/disciplinary-faults')?.body).toEqual({
      article: 'Artículo 60, numeral 2',
      description: 'Ausentarse del puesto sin permiso.',
      severity: 'serious',
      sanctions: ['suspension', 'dismissal'],
    });
  });
});

it('edita una falta y la deja inactiva', async () => {
  const sent = showCatalog();
  await openRow(FAULT.article);
  const dialog = await openDialog('Editar');
  await userEvent.click(within(dialog).getByLabelText('Llamado de atención'));
  await userEvent.selectOptions(within(dialog).getByLabelText('Estado'), 'false');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
  await vi.waitFor(() => {
    const patch = sent.find((request) => request.method === 'PATCH');
    expect(patch?.body).toMatchObject({ sanctions: ['warning'], active: false });
    expect(patch?.headers['If-Match']).toBe('"1"');
  });
});

function showCitations(): void {
  renderWithApi(
    <Screen>
      <MyCitations />
    </Screen>,
  );
}

it('el colaborador confirma que recibió la citación', async () => {
  const citation = disciplinaryCaseOf();
  const sent = serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-cases/read': () => json({ data: [citation] }),
    [`POST /v1/hr/me/disciplinary-cases/${citation.id}/actions/acknowledge`]: () => noContent(),
  });
  showCitations();
  expect(await screen.findByText(/Artículo 45, numeral 3/u)).toBeVisible();
  expect(screen.getByText(/Aún no se ha decidido nada/u)).toBeVisible();
  expect(screen.getByRole('button', { name: /Abrir la citación/u })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Enviar descargos por escrito' })).toBeNull();
  // La consulta es un POST: sin el código CSRF la API la rechaza y la sección no aparece.
  expect(sentTo(sent, '/me/disciplinary-cases/read')?.headers['X-CSRF-Token']).toBe(
    SESSION.csrf_token,
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Confirmo que recibí la citación DIS-2026-0001' }),
  );
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/acknowledge')).toBeDefined();
  });
});

it('mientras la citación se prepara, no la puede confirmar', async () => {
  const citation = disciplinaryCaseOf({ documents: [] });
  serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-cases/read': () => json({ data: [citation] }),
  });
  showCitations();
  expect(await screen.findByText(/La citación se está preparando/u)).toBeVisible();
  expect(screen.queryByRole('button', { name: /Confirmo/u })).toBeNull();
});

it('envía sus descargos por escrito después de recibir la citación', async () => {
  const citation = disciplinaryCaseOf({ notified_on: '2026-11-18', notified_via: 'platform' });
  const sent = serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-cases/read': () => json({ data: [citation] }),
    [`POST /v1/hr/me/disciplinary-cases/${citation.id}/actions/defense`]: () => noContent(),
  });
  showCitations();
  const dialog = await openDialog('Enviar descargos por escrito');
  await userEvent.type(
    within(dialog).getByLabelText('Sus descargos'),
    'Los retrasos se debieron al cierre de la vía principal.',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enviar descargos' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/defense')?.body).toEqual({
      defense: 'Los retrasos se debieron al cierre de la vía principal.',
      evidence_file_ids: [],
    });
  });
});
