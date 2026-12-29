'use client';

import { employeeAccessLogSchema, type EmployeeAccessLog } from '@arza/contracts';
import { Button } from '@arza/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows } from './hr-block';
import { HR_QUERY_ROOT } from './hr-queries';

function useAccessLog(employeeId: string) {
  const api = useApiClient();
  const path = `/v1/hr/employees/${employeeId}/access-log`;
  return useInfiniteQuery({
    queryKey: [...HR_QUERY_ROOT, path],
    queryFn: ({ signal, pageParam }) =>
      api.get(pageParam === null ? path : `${path}?cursor=${pageParam}`, {
        schema: employeeAccessLogSchema,
        signal,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
  });
}

function Entries({ entries }: { readonly entries: EmployeeAccessLog['data'] }): JSX.Element {
  return (
    <HrRows
      label="Registro de consultas"
      items={entries}
      empty="Nadie ha consultado esta ficha."
      keyOf={(entry) => entry.id}
      rowOf={(entry) => ({
        title: entry.person,
        detail: entry.section,
        status: <span className="tabular-nums">{formatDateTime(entry.occurred_at)}</span>,
      })}
    />
  );
}

/** Quién abrió la ficha y cuándo (B52). Sale de la auditoría: solo se consulta. */
export function AccessLogTab({ employeeId }: { readonly employeeId: string }): JSX.Element {
  const query = useAccessLog(employeeId);
  return (
    <HrBlock id="consultas" title="Registro de consultas">
      <HrNote>
        Cada apertura de esta ficha o de una de sus pestañas queda aquí. Nadie la puede cambiar.
      </HrNote>
      <QueryState query={query} loadingLabel="Cargando las consultas">
        {({ pages }) => <Entries entries={pages.flatMap(({ data }) => data)} />}
      </QueryState>
      {query.hasNextPage ? (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          pending={query.isFetchingNextPage}
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Cargando…' : 'Ver consultas anteriores'}
        </Button>
      ) : null}
    </HrBlock>
  );
}
