import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';

import type { AppError } from '../../../platform/errors/app-error.js';
import type { FileDownload } from '../application/files.js';

// Ver un archivo en el navegador (B54, ADR-031): una pestaña propia, nunca dentro de otra página.

/** Lo único que el navegador abre. Todo lo demás se descarga. */
const VIEWABLE: readonly string[] = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

/** El visor del navegador dibuja el archivo con sus propios estilos; no carga ni ejecuta nada más. */
const VIEW_POLICY =
  "default-src 'none'; img-src 'self'; object-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'";

export function showInBrowser(response: Response, file: FileDownload): StreamableFile {
  // `attachment` arma el nombre con tildes y, por su extensión, también un tipo: no se usa ese tipo.
  // Un PDF que se llame «x.html» debe abrirse como PDF, nunca como una página.
  response.attachment(file.fileName);
  if (VIEWABLE.includes(file.mimeType)) {
    const named = String(response.getHeader('Content-Disposition'));
    response.setHeader('Content-Disposition', named.replace(/^attachment/u, 'inline'));
  }
  response.setHeader('Content-Type', file.mimeType);
  response.setHeader('Content-Security-Policy', VIEW_POLICY);
  response.setHeader('Referrer-Policy', 'no-referrer');
  return new StreamableFile(file.content, { type: file.mimeType, length: file.sizeBytes });
}

/** La persona llega por una pestaña: el motivo se le muestra como texto, no como datos. */
export function viewProblemPage(response: Response, error: AppError): string {
  response.status(error.status).type('html');
  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>No se pudo mostrar el archivo</title><h1>No se pudo mostrar el archivo</h1><p>${error.message}</p><p>Puede cerrar esta pestaña.</p></html>`;
}
