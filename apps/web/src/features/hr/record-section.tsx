'use client';

import {
  downloadLinkResponseSchema,
  recordResponseSchema,
  type RecordSection,
  type RecordSectionResponse,
  type SaveRecordSection,
} from '@arza/contracts';
import { ForbiddenState } from '@arza/ui';
import { useQuery } from '@tanstack/react-query';
import type { JSX, ReactNode } from 'react';
import { z } from 'zod';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrActionButton } from './hr-dialog';
import { HR_QUERY_ROOT } from './hr-queries';

// Piezas comunes de las pestañas de la ficha (B52): traer la sección, guardarla completa con la
// versión que se vio y mostrar sus datos.

type ResponseOf<S extends RecordSection> = Extract<RecordSectionResponse, { section: S }>;

export interface SectionContext {
  readonly employeeId: string;
  readonly editable: boolean;
}

function recordPath(employeeId: string): string {
  return `/v1/hr/employees/${employeeId}/record`;
}

function isSection<S extends RecordSection>(
  record: RecordSectionResponse,
  section: S,
): record is ResponseOf<S> {
  return record.section === section;
}

/** Trae la sección y la muestra; abrirla queda en el registro de consultas. */
export function RecordTab<S extends RecordSection>(props: {
  readonly employeeId: string;
  readonly section: S;
  readonly children: (record: ResponseOf<S>) => ReactNode;
}): JSX.Element {
  const api = useApiClient();
  const path = `${recordPath(props.employeeId)}/${props.section}`;
  const query = useQuery({
    queryKey: [...HR_QUERY_ROOT, path],
    queryFn: ({ signal }) => api.get(path, { schema: recordResponseSchema, signal }),
  });
  return (
    <QueryState query={query} loadingLabel="Cargando la sección">
      {({ record }) =>
        isSection(record, props.section) ? <>{props.children(record)}</> : <ForbiddenState />
      }
    </QueryState>
  );
}

export type SaveSection = (
  change: SaveRecordSection,
  version: number,
  csrfToken: string,
) => Promise<unknown>;

export function useSaveSection(employeeId: string): SaveSection {
  const api = useApiClient();
  return (change, version, csrfToken) =>
    api.put(recordPath(employeeId), { body: { change }, csrfToken, version });
}

/** Pares de dato y valor; uno vacío se muestra como «Sin registrar». */
export function Facts(props: {
  readonly rows: readonly (readonly [label: string, value: string | null | undefined])[];
}): JSX.Element {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {props.rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="break-words">{value ?? 'Sin registrar'}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Abre el soporte de una fila o de un subsistema. */
export function OpenRecordSupport(props: {
  readonly employeeId: string;
  readonly section: RecordSection;
  readonly item: string;
  readonly name: string;
}): JSX.Element {
  const api = useApiClient();
  const path = `${recordPath(props.employeeId)}/${props.section}/${props.item}/download-link`;
  return (
    <HrActionButton
      label="Abrir soporte"
      pendingLabel="Abriendo…"
      ariaLabel={`Abrir el soporte de ${props.name}`}
      run={async (csrfToken) => {
        const link = await api.post(path, {
          body: {},
          csrfToken,
          schema: downloadLinkResponseSchema,
        });
        window.open(link.url, '_self');
      }}
    />
  );
}

/** Los campos opcionales que quedaron vacíos viajan como nulos. */
export function emptyToNull(
  values: Readonly<Record<string, string>>,
  keys: readonly string[],
): Record<string, string | null> {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      keys.includes(key) && value.trim() === '' ? null : value,
    ]),
  );
}

/** Sin un archivo nuevo, la fila conserva el soporte que ya tenía. */
export function keepSupport<T>(schema: z.ZodType<T>, current: string | null): z.ZodType<T> {
  return z.preprocess((value) => {
    if (typeof value !== 'object' || value === null) return value;
    const file = 'support_file_id' in value ? value.support_file_id : null;
    return { ...value, support_file_id: file ?? current };
  }, schema);
}

export const SUPPORT_LABEL = 'Soporte: PDF o imagen (opcional)';
export const VOLUNTARY_HELP =
  'Voluntario: la persona decide si responde (Ley 1581 de 2012, artículo 12).';
