'use client';

import { uploadLinkResponseSchema } from '@arza/contracts';
import { useState } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { useSession } from '../session/session-provider';

export interface FileSender {
  /** Porcentaje enviado, o null si no hay una subida en curso. */
  readonly progress: number | null;
  /** Pide el enlace de subida, envía el archivo y devuelve su identificador. */
  readonly send: (file: File) => Promise<string>;
}

/** Subida de un archivo por su enlace temporal (B14), con el porcentaje enviado. */
export function useFileSender(uploadsPath: string): FileSender {
  const api = useApiClient();
  const { session } = useSession();
  const [progress, setProgress] = useState<number | null>(null);
  const send = async (file: File): Promise<string> => {
    setProgress(0);
    try {
      const link = await api.post(uploadsPath, {
        body: { file_name: file.name, mime_type: file.type, size_bytes: file.size },
        schema: uploadLinkResponseSchema,
        csrfToken: session.csrf_token,
      });
      await api.putFile(link.upload_url, file, setProgress);
      return link.id;
    } finally {
      setProgress(null);
    }
  };
  return { progress, send };
}
