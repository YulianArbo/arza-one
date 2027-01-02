import { useEffect, useMemo } from 'react';

/** Dirección blob: del contenido, válida mientras se muestra; al quitarla se libera la memoria. */
export function useObjectUrl(blob: Blob | undefined): string | null {
  const url = useMemo(() => (blob === undefined ? null : URL.createObjectURL(blob)), [blob]);
  useEffect(
    () => () => {
      if (url !== null) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}
