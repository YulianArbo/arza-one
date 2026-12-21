import type { MyWorkRules, PermissionCode } from '@arza/contracts';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { json, mockApi, noContent, renderWithApi, SESSION } from '../../test-support/fake-api';
import { RequireSession } from '../session/session-provider';
import { ProfileWorkRules } from './profile-work-rules';

// Reglamento interno en «Mi perfil» (ajuste del 20/12/2026): el colaborador lo abre y confirma la
// lectura; sin reglamento escogido ve el aviso; quien lo escoge ve el botón para hacerlo.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/app/perfil',
}));

const PATH = '/v1/hr/me/work-rules';
const RULES: MyWorkRules = {
  document: { id: '01999a00-0000-7000-8000-0000000fe001', code: 'RIT-001', title: 'Reglamento' },
  version: {
    id: '01999a00-0000-7000-8000-0000000fe002',
    label: '00',
    published_at: '2026-11-13T15:00:00.000Z',
    pdf_ready: true,
  },
  acknowledged_at: null,
};

function grants(codes: readonly PermissionCode[]): object {
  return {
    roles: [
      { id: '01999a00-0000-7000-8000-00000000c040', code: 'COLABORADOR', name: 'Colaborador' },
    ],
    permissions: codes.map((code) => ({ code, scope: 'all' })),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(): void {
  renderWithApi(
    <RequireSession kind="internal">
      <ProfileWorkRules />
    </RequireSession>,
  );
}

it('muestra el reglamento vigente, abre el PDF y confirma la lectura', async () => {
  const open = vi.fn();
  vi.stubGlobal('open', open);
  let acknowledged = false;
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(grants(['hr.work_rules.read'])),
    [`GET ${PATH}`]: () =>
      json(acknowledged ? { ...RULES, acknowledged_at: '2026-12-20T15:00:00.000Z' } : RULES),
    [`POST ${PATH}/download-link`]: () =>
      json({ url: 'http://api.test/rit', expires_at: '2026-12-20T15:05:00.000Z' }),
    [`POST ${PATH}/actions/acknowledge`]: () => {
      acknowledged = true;
      return noContent();
    },
  });
  show();
  expect(await screen.findByText('13/11/2026')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Escoger el reglamento' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /Abrir el reglamento/u }));
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledWith('http://api.test/rit', '_self');
  });
  await userEvent.click(
    screen.getByRole('button', { name: 'Confirmo que leí el reglamento RIT-001 versión 00' }),
  );
  expect(await screen.findByText('Usted confirmó la lectura el 20/12/2026.')).toBeInTheDocument();
  expect(sent.some(({ path }) => path.endsWith('/actions/acknowledge'))).toBe(true);
});

it('avisa cuando todavía no hay reglamento y deja escogerlo a Talento humano', async () => {
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(grants(['hr.work_rules.read', 'hr.work_rules.manage'])),
    [`GET ${PATH}`]: () => json({ document: null, version: null, acknowledged_at: null }),
    'GET /v1/hr/work-rules': () => json({ document: null, version: null }),
  });
  show();
  expect(
    await screen.findByText(
      'Talento humano todavía no ha publicado el reglamento interno de trabajo.',
    ),
  ).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Escoger el reglamento' })).toBeInTheDocument();
});

it('no se muestra sin el permiso de leer el reglamento', async () => {
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(grants([])),
  });
  show();
  await vi.waitFor(() => {
    expect(screen.queryByText('Reglamento interno de trabajo')).toBeNull();
  });
});
