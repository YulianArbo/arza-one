'use client';

import {
  pendingPositionReviewListResponseSchema,
  type PendingPositionReview,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { usePermissions } from '../session/permissions';
import { HrNote, HrRows } from './hr-block';
import { useHrQuery } from './hr-queries';

// Fichas cuyo cargo no coincidía con el de la cuenta al migrar (B51, decisión 5): rige el de la
// ficha y Talento Humano lo confirma o asigna otro desde la ficha.

export function PositionReviews(): JSX.Element | null {
  const { can } = usePermissions();
  if (!can('hr.employee.manage')) return null;
  return <PendingReviews />;
}

function PendingReviews(): JSX.Element {
  const query = useHrQuery('/v1/hr/position-reviews', pendingPositionReviewListResponseSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando cargos por confirmar">
      {({ data }) => (data.length === 0 ? <></> : <ReviewList rows={data} />)}
    </QueryState>
  );
}

function ReviewList({ rows }: { readonly rows: readonly PendingPositionReview[] }): JSX.Element {
  return (
    <section aria-labelledby="position-reviews-title" className="flex flex-col gap-3">
      <h3 id="position-reviews-title" className="text-base font-semibold">
        Cargos por confirmar ({rows.length})
      </h3>
      <HrNote>
        La cuenta y la ficha tenían cargos distintos. Rige el de la ficha hasta que usted lo
        confirme o asigne otro.
      </HrNote>
      <HrRows
        label="Cargos por confirmar"
        items={rows}
        empty=""
        keyOf={(row) => row.employee.id}
        rowOf={(row) => ({
          title: (
            <Link
              className="underline"
              href={`/app/talento-y-sst/colaboradores/${row.employee.id}`}
            >
              {row.employee.name}
            </Link>
          ),
          detail: `Ficha: ${row.position.name} · Cuenta: ${row.account_position?.name ?? 'sin cargo'}`,
          status: <Badge tone="warning">Por confirmar</Badge>,
        })}
      />
    </section>
  );
}
