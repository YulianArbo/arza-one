import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DOCUMENT_ID, documentOf } from '../../test-support/doc-fixtures';
import { json, renderWithApi } from '../../test-support/fake-api';
import { DESIGNER, OUTPUT_ID, outputOf, serveForms } from '../../test-support/form-fixtures';
import { openRow } from '../../test-support/hr-fixtures';
import { Screen } from '../../test-support/privacy-fixtures';
import { OutputTemplatesPanel } from './output-templates';

// Plantilla maestra desde el Word oficial (B49, E3): se elige el documento vigente, se crea el
// borrador con la copia, se ve de dónde salió y se descarga su Word para ponerle las marcas.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/app/administracion/plantillas-de-salida',
}));

const WORD_FILE = '01999a00-0000-7000-8000-0000000f0e01';

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderPanel() {
  return renderWithApi(
    <Screen>
      <OutputTemplatesPanel />
    </Screen>,
  );
}

describe('plantilla desde un documento vigente', () => {
  it('pide elegir el documento y crea el borrador con su copia', async () => {
    const sent = serveForms(DESIGNER, {
      'GET /v1/documents': () =>
        json({
          data: [
            documentOf(),
            documentOf({ id: OUTPUT_ID, code: 'FT-SGC-099', status: 'obsolete' }),
          ],
          next_cursor: null,
        }),
      'POST /v1/output-templates/from-document': () => json({ id: OUTPUT_ID }, 201),
    });
    renderPanel();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Desde un documento vigente' }),
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear borrador' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Elija el documento vigente');
    await userEvent.type(within(dialog).getByLabelText('Buscar el documento'), 'PR');
    const choice = within(dialog).getByLabelText('Documento vigente');
    await within(choice).findByRole('option', { name: 'PR-SGC-001 · Control de documentos' });
    expect(within(choice).queryByRole('option', { name: /FT-SGC-099/u })).toBeNull();
    await userEvent.selectOptions(choice, DOCUMENT_ID);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear borrador' }));
    await vi.waitFor(() => {
      expect(sent.find((r) => r.method === 'POST')?.body).toEqual({ document_id: DOCUMENT_ID });
    });
  });
});

describe('plantilla copiada de un documento', () => {
  it('muestra el documento de origen y descarga el Word de la plantilla', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    const copied = outputOf({
      engine: 'docx',
      body: null,
      file: { id: WORD_FILE, file_name: 'FT-GTH-096 plantilla.docx' },
      variables: [],
      source: { document_id: DOCUMENT_ID, code: 'FT-GTH-096', version_label: '00' },
    });
    const url = 'http://localhost:4000/v1/files/downloads/token';
    serveForms(DESIGNER, {
      'GET /v1/output-templates': () => json({ data: [copied] }),
      [`GET /v1/output-templates/${OUTPUT_ID}`]: () => json(copied),
      [`POST /v1/files/${WORD_FILE}/download-link`]: () =>
        json({ url, expires_at: '2026-11-28T15:05:00.000Z' }),
    });
    renderPanel();
    await openRow('FT-SGC-001');
    expect(await screen.findByText('Copia de FT-GTH-096 versión 00')).toBeVisible();
    await userEvent.click(await screen.findByRole('button', { name: 'Descargar Word' }));
    await vi.waitFor(() => {
      expect(open).toHaveBeenCalledWith(url, '_self');
    });
  });
});
