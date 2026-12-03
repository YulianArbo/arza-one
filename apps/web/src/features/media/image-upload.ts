'use client';

import {
  IMAGE_ERROR_CODES,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  uploadLinkResponseSchema,
} from '@arza/contracts';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
  type QueryKey,
  type UseMutationResult,
} from '@tanstack/react-query';

import { ApiError } from '../../lib/api/api-error';
import { useApiClient } from '../../lib/api/api-provider';
import { useSession } from '../session/session-provider';
import { MEDIA_KEYS } from './media-queries';

// Subir una foto o un logo (B22A): pedir el enlace, enviar la imagen y usarla. El antivirus tarda
// unos segundos; mientras revisa, la API responde «todavía en revisión» y la web vuelve a intentar.

const WAIT_MS = 1500;
const ATTEMPTS = 20;

/** Qué imágenes se aceptan, según para qué se usan. */
export interface ImageRules {
  readonly types: readonly string[];
  readonly maxBytes: number;
  /** Para los mensajes: «PNG o JPG». */
  readonly typesLabel: string;
}

export const PROFILE_IMAGE_RULES: ImageRules = {
  types: IMAGE_TYPES,
  maxBytes: MAX_IMAGE_BYTES,
  typesLabel: 'PNG o JPG',
};

/** Problema de la imagen elegida, antes de enviarla; null si sirve. */
export function imageProblem(file: File, rules: ImageRules = PROFILE_IMAGE_RULES): string | null {
  if (!rules.types.includes(file.type)) return `Use una imagen ${rules.typesLabel}.`;
  if (file.size > rules.maxBytes) return `La imagen debe pesar hasta ${imageLimit(rules)}.`;
  return null;
}

/** «2 MB». */
export function imageLimit(rules: ImageRules): string {
  return `${String(rules.maxBytes / 1024 / 1024)} MB`;
}

export interface ImageTarget {
  /** Ruta que entrega el enlace de subida. */
  readonly uploads: string;
  /** Ruta que usa la imagen (PUT), la quita (DELETE) y la muestra (GET). */
  readonly image: string;
  /** Ruta que la muestra, si no es la misma (el logo de la empresa, B48). */
  readonly view?: string;
  /** Consultas que cambian con la imagen, como el perfil o la ficha del tercero. */
  readonly refresh: readonly QueryKey[];
}

/** Vuelve a pedir la imagen desde cero (sin mostrar la anterior) y lo que depende de ella. */
async function refreshAfter(client: QueryClient, target: ImageTarget): Promise<void> {
  await client.resetQueries({ queryKey: MEDIA_KEYS.image(target.view ?? target.image) });
  await Promise.all(target.refresh.map((queryKey) => client.invalidateQueries({ queryKey })));
}

function isScanning(error: unknown): boolean {
  return error instanceof ApiError && error.code === IMAGE_ERROR_CODES.scanning;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Repite el envío mientras el antivirus revisa la imagen. */
export async function whileScanning<T>(send: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await send();
    } catch (error) {
      if (!isScanning(error) || attempt === ATTEMPTS) throw error;
      await wait(WAIT_MS);
    }
  }
}

/** Sube la imagen elegida en un formulario y devuelve su identificador; se usa al guardar. */
export function useFormImageUpload(uploadsPath: string): UseMutationResult<string, Error, File> {
  const api = useApiClient();
  const { session } = useSession();
  return useMutation({
    mutationFn: async (file: File) => {
      const body = { file_name: file.name, mime_type: file.type, size_bytes: file.size };
      const link = await api.post(uploadsPath, {
        body,
        schema: uploadLinkResponseSchema,
        csrfToken: session.csrf_token,
      });
      await api.putFile(link.upload_url, file);
      return link.id;
    },
  });
}

export function useImageUpload(target: ImageTarget): UseMutationResult<void, Error, File> {
  const api = useApiClient();
  const { session } = useSession();
  const client = useQueryClient();
  const csrfToken = session.csrf_token;
  return useMutation({
    mutationFn: async (file: File) => {
      const body = { file_name: file.name, mime_type: file.type, size_bytes: file.size };
      const link = await api.post(target.uploads, {
        body,
        schema: uploadLinkResponseSchema,
        csrfToken,
      });
      await api.putFile(link.upload_url, file);
      await whileScanning(() => api.put(target.image, { body: { file_id: link.id }, csrfToken }));
    },
    onSuccess: () => refreshAfter(client, target),
  });
}

export function useImageRemoval(target: ImageTarget): UseMutationResult<void, Error, void> {
  const api = useApiClient();
  const { session } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete(target.image, { csrfToken: session.csrf_token }),
    onSuccess: () => refreshAfter(client, target),
  });
}
