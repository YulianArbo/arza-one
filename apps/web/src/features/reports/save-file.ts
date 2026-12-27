import type { DownloadedFile } from '../../lib/api/api-client';

/** Entrega el archivo al navegador para que la persona lo guarde. */
export function save(file: DownloadedFile): void {
  const url = URL.createObjectURL(file.content);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.fileName;
  link.click();
  URL.revokeObjectURL(url);
}
