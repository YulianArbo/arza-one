import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { apiError, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { VerifySection } from './verify-section';

// Verificación en la portada («Retícula viva», 12/2026): «El archivo no cambió» solo con el PDF.
// Datos ficticios.

const CODE = 'ABCD-EFGH-JKLM';
const DOCUMENT = {
  code: 'CTR-2026-0001',
  company: 'Empresa ficticia S.A.S.',
  completed_at: '2026-12-23T19:32:00.000Z',
  signatures: 2,
  verification_code: CODE,
};

async function verify(options: { readonly code?: string; readonly file?: File }): Promise<void> {
  renderWithApi(<VerifySection />);
  if (options.code !== undefined)
    await userEvent.type(screen.getByLabelText('Código de verificación'), options.code);
  if (options.file !== undefined)
    await userEvent.upload(screen.getByLabelText('Archivo PDF (opcional)'), options.file);
  await userEvent.click(screen.getByRole('button', { name: 'Verificar' }));
}

it('con el código marca lo que comprobó, sin afirmar que el archivo no cambió', async () => {
  const sent = mockApi({
    'POST /v1/public/verifications': () => json({ result: 'valid', document: DOCUMENT }),
  });
  await verify({ code: CODE.toLowerCase() });
  const found = await screen.findByText('Documento encontrado');
  expect(found.closest('li')).toHaveAttribute('data-ok');
  expect(screen.getByText('2 firmas')).toBeInTheDocument();
  expect(screen.queryByText(/El archivo no cambió/u)).toBeNull();
  expect(screen.getByText(/cargue el PDF$/u).closest('li')).not.toHaveAttribute('data-ok');
  // El consecutivo interno del documento no se muestra.
  expect(screen.queryByText(new RegExp(DOCUMENT.code, 'u'))).toBeNull();
  expect(sent[0]?.body).toEqual({ code: CODE });
});

it('con el PDF confirma que no cambió y muestra su huella', async () => {
  const sent = mockApi({
    'POST /v1/public/verifications': () => json({ result: 'valid', document: DOCUMENT }),
  });
  await verify({ file: new File(['contenido'], 'contrato.pdf', { type: 'application/pdf' }) });
  const unchanged = await screen.findByText('El archivo no cambió después de firmado');
  expect(unchanged.closest('li')).toHaveAttribute('data-ok');
  const { sha256 } = sent[0]?.body as { sha256: string };
  expect(screen.getByText(sha256)).toBeInTheDocument();
});

it('un código que no existe, un archivo distinto y un código mal escrito dicen qué hacer', async () => {
  mockApi({
    'POST /v1/public/verifications': () => json({ result: 'not_found', document: null }),
  });
  await verify({ code: CODE });
  expect(await screen.findByText(/^No encontramos ese código/u)).toBeVisible();
  await userEvent.clear(screen.getByLabelText('Código de verificación'));
  await userEvent.type(screen.getByLabelText('Código de verificación'), 'ABC');
  await userEvent.click(screen.getByRole('button', { name: 'Verificar' }));
  expect(screen.getByText(/tiene la forma XXXX-XXXX-XXXX/u)).toBeVisible();
});

it('avisa si el archivo no es el firmado o si el servicio falla', async () => {
  let answer = (): Response => json({ result: 'mismatch', document: null });
  mockApi({ 'POST /v1/public/verifications': () => answer() });
  await verify({ code: CODE });
  expect(await within(screen.getByRole('status')).findByText(/NO coincide/u)).toBeVisible();
  answer = () => apiError(429, 'RATE_LIMITED', 'Espere un minuto.');
  await userEvent.click(screen.getByRole('button', { name: 'Verificar' }));
  expect(await screen.findByText(/Espere un minuto/u)).toBeVisible();
});
