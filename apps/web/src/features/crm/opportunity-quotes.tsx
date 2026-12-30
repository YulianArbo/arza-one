'use client';

import { Button } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { HrBlock } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { CRM_PATHS } from './labels';
import { useQuotes } from './queries';
import { QuoteTable } from './quote-list';

// Cotizaciones de una oportunidad (B23), en su ficha: la última versión de cada una y el botón
// para crear otra mientras la oportunidad siga abierta.

export function OpportunityQuotes(props: {
  readonly opportunityId: string;
  readonly open: boolean;
}): JSX.Element | null {
  const { can } = usePermissions();
  const canRead = can('crm.quote.read');
  const quotes = useQuotes({ opportunity_id: props.opportunityId, limit: '50' }, canRead);
  if (!canRead) return null;
  return (
    <HrBlock
      id="cotizaciones"
      title="Cotizaciones"
      action={
        props.open && can('crm.quote.create') ? (
          <Button asChild variant="outline" size="sm">
            <Link href={CRM_PATHS.newQuote(props.opportunityId)}>Nueva cotización</Link>
          </Button>
        ) : null
      }
    >
      <QueryState query={quotes} loadingLabel="Cargando las cotizaciones">
        {(data) => (
          <QuoteTable
            quotes={data.data}
            showOpportunity={false}
            empty="Esta oportunidad todavía no tiene cotizaciones."
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
