import { fileViewUrl } from '@arza/contracts';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { MINUTE } from '../iam/support/iam-fixtures.js';
import type { Person } from '../iam/support/access-scenario.js';
import { FileScenario, pdfFile, samplePdf, type SampleFile } from './support/file-scenario.js';

// Ver un archivo en el navegador (B54, ADR-031): en línea solo PDF e imágenes, Word y Excel como
// copia en PDF, con el mismo enlace de cinco minutos y su registro en la auditoría.

const scenario = new FileScenario('archivos ver');

const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Lo mínimo para reconocer un Word por su contenido. */
function wordFile(name = 'Carta de prueba.docx'): SampleFile {
  const header = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
  return { name, type: WORD, content: Buffer.concat([header, Buffer.from('word/document.xml')]) };
}

async function viewUrl(person: Person, file: SampleFile): Promise<{ id: string; url: string }> {
  const { id, result } = await scenario.upload(person, file);
  expect(result).toBe('available');
  return { id, url: fileViewUrl((await scenario.downloadLink(person, id)).url) };
}

/** Gotenberg de mentira: la conversión real se prueba en el worker. */
function gotenberg(answer: Response): MockInstance<typeof fetch> {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ver un archivo', () => {
  it('un PDF se ve en línea, sin guardarse en caché ni cargar nada más', async () => {
    const person = await scenario.uploader();
    const content = samplePdf();
    const { url } = await viewUrl(person, pdfFile(content));
    const response = await scenario.fetchLink(url);
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toMatch(
      /^inline; filename="Informe de visita/u,
    );
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(response.body).toStrictEqual(content);
  });

  it('un Word se ve como copia en PDF y no se guarda otra copia', async () => {
    const person = await scenario.uploader();
    const { url } = await viewUrl(person, wordFile());
    const pdf = samplePdf('copia');
    const call = gotenberg(new Response(new Uint8Array(pdf)));
    const response = await scenario.fetchLink(url);
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toBe('inline; filename="Carta de prueba.pdf"');
    expect(response.body).toEqual(pdf);
    expect(call).toHaveBeenCalledOnce();
  });

  it('un Word dañado lo explica en una página y pide descargarlo', async () => {
    const person = await scenario.uploader();
    const { url } = await viewUrl(person, wordFile());
    gotenberg(new Response('dañado', { status: 400 }));
    const response = await scenario.fetchLink(url);
    expect(response.status).toBe(422);
    expect(response.headers['content-type']).toContain('text/html');
    expect(String(response.body)).toContain('Descárguelo para abrirlo en su equipo');
  });
});

describe('controles al ver un archivo', () => {
  it('un enlace vencido o inventado no muestra nada', async () => {
    const person = await scenario.uploader();
    const { url } = await viewUrl(person, pdfFile());
    scenario.clock.advance(5 * MINUTE);
    const expired = await scenario.fetchLink(url);
    expect(expired.status).toBe(404);
    expect(String(expired.body)).toContain('El enlace no es válido');
    const invented = await scenario.fetchLink('http://localhost:4000/v1/files/views/inventado');
    expect(invented.status).toBe(404);
  });

  it('queda en la auditoría como vista, no como descarga', async () => {
    const person = await scenario.uploader();
    const { id, url } = await viewUrl(person, pdfFile());
    await scenario.fetchLink(url);
    const events = await scenario.inTenant((tx) =>
      tx.auditEvent.findMany({ where: { entityId: id } }),
    );
    const actions = events.map((event) => event.action);
    expect(actions).toContain('doc.file.view');
    expect(actions).not.toContain('doc.file.download');
  });
});
