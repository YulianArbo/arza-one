'use client';

import {
  pendingPositionReviewListResponseSchema,
  type PendingPositionReview,
} from '@arza/contracts';
import Link from 'next/link';
import type { JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { usePermissions } from '../session/permissions';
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
    <section aria-labelledby="position-reviews-title" className="space-y-2 rounded-md border p-3">
      <h3 id="position-reviews-title" className="font-semibold">
        Cargos por confirmar ({rows.length})
      </h3>
      <p className="text-sm">
        La cuenta y la ficha tenían cargos distintos. Rige el de la ficha hasta que usted lo
        confirme o asigne otro.
      </p>
      <ul className="divide-y">
        {rows.map((row) => (
          <li key={row.employee.id} className="py-2">
            <Link
              className="font-semibold underline"
              href={`/app/talento-y-sst/colaboradores/${row.employee.id}`}
            >
              {row.employee.name}
            </Link>
            <span className="text-sm">
              {' '}
              · Ficha: {row.position.name} · Cuenta: {row.account_position?.name ?? 'sin cargo'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
