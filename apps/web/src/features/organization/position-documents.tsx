'use client';

import { positionDocumentListResponseSchema } from '@arza/contracts';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { documentPath } from '../documents/labels';
import { usePermissions } from '../session/permissions';

/**
 * Documentos vigentes que aplican a un cargo, como su manual de funciones (ficha 17.1). El vínculo
 * se crea en Documentos. Todas las filas comparten la misma consulta.
 */
export function PositionDocuments({ positionId }: { readonly positionId: string }): JSX.Element {
  const api = useApiClient();
  const enabled = usePermissions().can('doc.document.read');
  const query = useQuery({
    queryKey: ['documents', 'positions'],
    queryFn: ({ signal }) =>
      api.get('/v1/documents/positions', { schema: positionDocumentListResponseSchema, signal }),
    enabled,
  });
  if (query.isError) return <>No se pudo consultar</>;
  const documents = (query.data?.data ?? []).filter((item) => item.position_id === positionId);
  if (documents.length === 0) return <>—</>;
  return (
    <ul className="flex flex-col gap-1">
      {documents.map((item) => (
        <li key={item.document_id}>
          <Link
            href={documentPath(item.document_id)}
            className="text-primary underline-offset-4 hover:underline"
          >
            {item.code} · {item.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}
