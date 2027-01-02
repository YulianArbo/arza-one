import { fileViewUrl } from '@arza/contracts';

import type { DownloadedFile } from '../../lib/api/api-client';

// Ver un documento (B54, ADR-031): en una pestaña nueva, sin descargarlo.

/** Cuánto vive la copia en memoria de un documento abierto: lo que tarda la pestaña en leerlo. */
const COPY_MS = 60_000;

/** Abre la dirección en otra pestaña; si el navegador no deja abrirla, en esta misma. */
function openInTab(url: string): void {
  const tab = window.open('', '_blank');
  if (tab) {
    // Lo que se abre no puede manejar esta pestaña.
    tab.opener = null;
    tab.location.replace(url);
  } else window.open(url, '_self');
}

/** Muestra el archivo de un enlace de descarga. Word y Excel llegan como copia en PDF. */
export function openDocument(downloadUrl: string): void {
  openInTab(fileViewUrl(downloadUrl));
}

/** Muestra un PDF que ya llegó completo, como los de las páginas públicas sin sesión. */
export function openContent(file: DownloadedFile): void {
  const url = URL.createObjectURL(file.content);
  openInTab(url);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, COPY_MS);
}
