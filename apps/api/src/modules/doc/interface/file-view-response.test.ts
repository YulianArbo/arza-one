import { Readable } from 'node:stream';

import express, { type Response } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { showInBrowser } from './file-view-response.js';

// El tipo que se entrega es el revisado al subir el archivo, nunca el que sugiere su nombre.

async function served(fileName: string, mimeType: string): Promise<request.Response> {
  const app = express();
  app.get('/', (_request, response: Response) => {
    const content = Buffer.from('contenido');
    const file = {
      fileName,
      mimeType,
      sizeBytes: content.length,
      content: Readable.from([content]),
    };
    showInBrowser(response, file).getStream().pipe(response);
  });
  return request(app).get('/');
}

describe('archivo para ver en el navegador', () => {
  it('un PDF llamado como una página se entrega como PDF', async () => {
    const response = await served('engaño.html', 'application/pdf');
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toMatch(/^inline;/u);
  });

  it('un tipo que el navegador no debe abrir sale como adjunto', async () => {
    const response = await served('pagina.html', 'text/html');
    expect(response.headers['content-disposition']).toMatch(/^attachment;/u);
  });
});
