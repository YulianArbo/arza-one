import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  apiError,
  json,
  mockApi,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { CLIENT_ADMIN, PortalScreen, servePortal } from '../../test-support/portal-fixtures';
import { PublicPqrsfForm } from '../care-site/public-pqrsf-form';
import { PublicPrivacyRequestForm } from '../care-site/public-privacy-request';
import { PortalPrivacyRequests } from '../portal/portal-privacy-requests';
import { NewPqrsf } from '../portal/portal-support-forms';
import { registeredNoticeLabel } from './request-notice';

// El aviso de privacidad en las PQRSF y en las solicitudes sobre datos (checklist B11): se muestra
// el vigente, viaja su versión y, si cambió, se lee el nuevo sin perder lo escrito. Datos ficticios.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/portal/soporte',
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

const SITE_NOTICE = 'GET /v1/public/privacy-requests/notice';
const PORTAL_NOTICE = 'GET /v1/portal/me/privacy-requests/notice';

function notice(version: number) {
  return {
    id: `01999a00-0000-7000-8000-00000000000${String(version)}`,
    title: 'Aviso de privacidad',
    body: `Texto ficticio número ${String(version)}.`,
    version_number: version,
  };
}

const RECEIPT = {
  code: 'PRV-2026-0007',
  kind: 'inquiry',
  received_at: '2026-11-23T15:00:00.000Z',
  due_on: '2026-12-15',
};

const FILED = {
  code: 'PQRSF-2026-0007',
  type: 'petition',
  received_at: '2026-11-07T15:00:00.000Z',
  due_on: '2026-11-30',
};

const posted = (sent: SentRequest[]) =>
  sent.filter((request) => request.method === 'POST').map((request) => request.body);

async function fillPqrsf(): Promise<void> {
  await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez');
  await userEvent.type(screen.getByLabelText('Correo'), 'ana@ejemplo.test');
  await userEvent.type(screen.getByLabelText('Asunto'), 'Demora en la entrega');
  await userEvent.type(screen.getByLabelText(/qué pasó/u), 'El entregable llegó tarde.');
  await userEvent.click(screen.getByRole('checkbox'));
}

describe('aviso en el sitio público', () => {
  it('muestra el texto vigente y envía su versión con la PQRSF', async () => {
    const sent = mockApi({
      [SITE_NOTICE]: () => json({ notice: notice(1) }),
      'POST /v1/public/pqrsf': () => json(FILED, 201),
    });
    renderWithApi(<PublicPqrsfForm />);
    expect(await screen.findByText('Texto ficticio número 1.')).toBeVisible();
    expect(screen.getByText('Aviso de privacidad (versión 1)')).toBeVisible();
    await fillPqrsf();
    await userEvent.click(screen.getByRole('button', { name: 'Radicar' }));
    expect(await screen.findByText('PQRSF-2026-0007')).toBeVisible();
    expect(posted(sent)).toEqual([expect.objectContaining({ notice_id: notice(1).id })]);
  });

  it('si el aviso cambió, muestra el nuevo, desmarca la casilla y conserva lo escrito', async () => {
    let current = 1;
    const sent = mockApi({
      [SITE_NOTICE]: () => json({ notice: notice(current) }),
      'POST /v1/public/pqrsf': (request) =>
        (request.body as { notice_id: string }).notice_id === notice(2).id
          ? json(FILED, 201)
          : apiError(409, 'PRIVACY_NOTICE_OUTDATED', 'El aviso de privacidad cambió.'),
    });
    renderWithApi(<PublicPqrsfForm />);
    await screen.findByText('Texto ficticio número 1.');
    await fillPqrsf();
    current = 2;
    await userEvent.click(screen.getByRole('button', { name: 'Radicar' }));
    expect(await screen.findByText('Texto ficticio número 2.')).toBeVisible();
    expect(screen.getByText('El aviso de privacidad cambió.')).toBeVisible();
    await waitFor(() => {
      expect(screen.getByRole('checkbox')).not.toBeChecked();
    });
    expect(screen.getByLabelText('Asunto')).toHaveValue('Demora en la entrega');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Radicar' }));
    expect(await screen.findByText('PQRSF-2026-0007')).toBeVisible();
    expect(posted(sent)).toHaveLength(2);
  });
});

describe('aviso en el sitio público', () => {
  it('sin un aviso publicado la solicitud sobre datos se presenta igual', async () => {
    const sent = mockApi({
      [SITE_NOTICE]: () => json({ notice: null }),
      'POST /v1/public/privacy-requests': () => json(RECEIPT, 201),
    });
    renderWithApi(<PublicPrivacyRequestForm />);
    await userEvent.type(screen.getByLabelText('Nombre completo'), 'Titular Ficticio');
    await userEvent.type(screen.getByLabelText('Número de documento'), '1000000001');
    await userEvent.type(screen.getByLabelText('Correo'), 'titular@ejemplo.test');
    await userEvent.type(screen.getByLabelText('Cuéntenos qué necesita'), 'Quiero ver mis datos.');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Enviar la solicitud' }));
    expect(await screen.findByText('PRV-2026-0007')).toBeVisible();
    expect(posted(sent)).toEqual([expect.objectContaining({ notice_id: null })]);
  });
});

function showPortal(ui: ReactNode): void {
  renderWithApi(<PortalScreen>{ui}</PortalScreen>);
}

describe('aviso en el portal', () => {
  it('la solicitud sobre sus datos lo muestra y envía su versión', async () => {
    const sent = servePortal(CLIENT_ADMIN, {
      [PORTAL_NOTICE]: () => json({ notice: notice(4) }),
      'POST /v1/portal/me/privacy-requests': () => json(RECEIPT, 201),
    });
    showPortal(<PortalPrivacyRequests />);
    expect(await screen.findByText('Texto ficticio número 4.')).toBeVisible();
    await userEvent.type(screen.getByLabelText('Su número de documento'), '1000000001');
    await userEvent.type(screen.getByLabelText('Cuéntenos qué necesita'), 'Quiero ver mis datos.');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar la solicitud' }));
    expect(await screen.findByText(/PRV-2026-0007/u)).toBeVisible();
    expect(posted(sent)).toContainEqual(expect.objectContaining({ notice_id: notice(4).id }));
  });

  it('la PQRSF también', async () => {
    const sent = servePortal(CLIENT_ADMIN, {
      [PORTAL_NOTICE]: () => json({ notice: notice(4) }),
      'POST /v1/portal/pqrsf': () =>
        json({ id: notice(9).id, code: FILED.code, due_on: FILED.due_on }, 201),
    });
    showPortal(<NewPqrsf />);
    await userEvent.click(await screen.findByRole('button', { name: 'Radicar PQRSF' }));
    expect(await screen.findByText('Texto ficticio número 4.')).toBeVisible();
    await userEvent.type(screen.getByLabelText('Asunto'), 'Horario de atención');
    await userEvent.type(screen.getByLabelText('Cuéntenos'), 'Quisiera atención los sábados.');
    await userEvent.click(screen.getByRole('button', { name: 'Radicar' }));
    expect(await screen.findByText(/PQRSF-2026-0007/u)).toBeVisible();
    expect(posted(sent)).toContainEqual(expect.objectContaining({ notice_id: notice(4).id }));
  });
});

describe('versión registrada en la ficha', () => {
  it('dice el título y la versión, o que no quedó registro', () => {
    expect(registeredNoticeLabel({ title: 'Aviso de privacidad', version_number: 3 })).toBe(
      'Aviso de privacidad (versión 3)',
    );
    expect(registeredNoticeLabel(null)).toBe('Sin aviso registrado');
  });
});
