import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { forgetLinkToken } from '../access/link-token';
import { ClientCertificate } from './client-certificate';

// La página del certificado laboral del retirado (B51, decisión 34): abre el enlace del correo
// personal, sin sesión, y descarga el PDF. La llave va en el cuerpo, nunca en la dirección.

const TOKEN = 'C'.repeat(43);
const CERTIFICATE = {
  code: 'CER-2026-0001',
  company: { name: 'Empresa Ficticia S.A.S.', tax_id: '900000000-1' },
  expires_at: '2027-01-06T15:00:00.000Z',
};

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:certificado');
  URL.revokeObjectURL = vi.fn();
  window.history.replaceState(null, '', `/certificado-laboral#token=${TOKEN}`);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function pdf(): Response {
  return new Response(new Blob(['%PDF-1.7'], { type: 'application/pdf' }), {
    status: 200,
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': 'attachment; filename="Certificado.pdf"',
    },
  });
}

describe('la página del certificado laboral', () => {
  it('muestra el certificado y descarga el PDF; la llave va en el cuerpo', async () => {
    const sent = mockApi({
      'POST /v1/public/hr/certificates/open': () => json(CERTIFICATE),
      'POST /v1/public/hr/certificates/document': () => pdf(),
    });
    renderWithApi(<ClientCertificate />);
    const heading = await screen.findByRole('heading', {
      name: 'Certificado laboral CER-2026-0001',
    });
    expect(heading).toBeVisible();
    expect(window.location.hash).toBe('');
    expect(sent[0]?.body).toEqual({ token: TOKEN });
    expect(screen.getByText(/Empresa Ficticia S\.A\.S\. · NIT 900000000-1/u)).toBeVisible();
    expect(screen.getByText(/vale hasta el 06\/01\/2027\. Después/u)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Descargar el certificado' }));
    await vi.waitFor(() => {
      const download = sent.find((request) => request.path.endsWith('/document'));
      expect(download?.body).toEqual({ token: TOKEN });
    });
  });

  it('explica el enlace vencido', async () => {
    mockApi({
      'POST /v1/public/hr/certificates/open': () =>
        apiError(404, 'NOT_FOUND', 'Este enlace no es válido o ya venció.'),
    });
    renderWithApi(<ClientCertificate />);
    expect(await screen.findByText(/no es válido o ya venció/u)).toBeVisible();
  });

  it('avisa cuando el enlace llega incompleto', async () => {
    forgetLinkToken();
    window.history.replaceState(null, '', '/certificado-laboral');
    mockApi({});
    renderWithApi(<ClientCertificate />);
    expect(await screen.findByText(/El enlace no está completo/u)).toBeVisible();
  });
});

it('explica si no puede descargar un certificado que ya abrió', async () => {
  mockApi({
    'POST /v1/public/hr/certificates/open': () => json(CERTIFICATE),
    'POST /v1/public/hr/certificates/document': () =>
      apiError(404, 'NOT_FOUND', 'El certificado ya no está disponible.'),
  });
  renderWithApi(<ClientCertificate />);
  await userEvent.click(await screen.findByRole('button', { name: 'Descargar el certificado' }));
  expect(await screen.findByText('El certificado ya no está disponible.')).toBeVisible();
});

it('abre el certificado en otra pestaña sin descargarlo', async () => {
  const open = vi.fn(() => null);
  vi.stubGlobal('open', open);
  mockApi({
    'POST /v1/public/hr/certificates/open': () => json(CERTIFICATE),
    'POST /v1/public/hr/certificates/document': () => pdf(),
  });
  renderWithApi(<ClientCertificate />);
  await userEvent.click(await screen.findByRole('button', { name: 'Ver el certificado' }));
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledWith('blob:certificado', '_self');
  });
  expect(open).toHaveBeenCalledWith('', '_blank');
});
