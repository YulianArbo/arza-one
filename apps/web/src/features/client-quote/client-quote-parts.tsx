'use client';

import type { PublicQuote } from '@arza/contracts';
import { FactList } from '@arza/ui';
import type { JSX } from 'react';

import { RecordTable } from '../../components/record-table';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { SERVICE_UNITS, formatPesos, formatRate } from '../crm/labels';
import type { HrRow } from '../hr/hr-block';

// Partes de la cotización que ve el cliente (B23): ítems, totales y condiciones.

type QuoteItem = PublicQuote['items'][number];

const HEADERS = ['Descripción', 'Cantidad', 'Valor unitario', 'Desc.', 'IVA', 'Total'];

function quantityOf(item: QuoteItem): string {
  return formatRate(item.quantity).replace(' %', '');
}

function itemRow(item: QuoteItem): HrRow {
  return {
    title: item.description,
    detail: `${quantityOf(item)} · ${SERVICE_UNITS[item.unit]}`,
    status: <span className="font-semibold tabular-nums">{formatPesos(item.line_total)}</span>,
    content: (
      <FactList
        facts={[
          { label: 'Valor unitario', value: formatPesos(item.unit_price) },
          { label: 'Descuento', value: formatRate(item.discount_percent) },
          { label: 'IVA', value: formatRate(item.tax_rate) },
        ]}
      />
    ),
  };
}

export function ItemsTable({ quote }: { readonly quote: PublicQuote }): JSX.Element {
  return (
    <RecordTable
      label="Servicios cotizados"
      headers={HEADERS}
      items={quote.items}
      keyOf={(item) => String(item.position)}
      cellsOf={(item) => [
        <span key="description">
          {item.description}
          <span className="block text-xs text-muted-foreground">{SERVICE_UNITS[item.unit]}</span>
        </span>,
        quantityOf(item),
        formatPesos(item.unit_price),
        formatRate(item.discount_percent),
        formatRate(item.tax_rate),
        formatPesos(item.line_total),
      ]}
      rowOf={itemRow}
    />
  );
}

export function Totals({ quote }: { readonly quote: PublicQuote }): JSX.Element {
  return (
    <dl aria-label="Totales" className="ml-auto grid grid-cols-[auto_auto] gap-x-6 gap-y-1">
      <dt>Subtotal</dt>
      <dd className="text-right tabular-nums">{formatPesos(quote.subtotal)}</dd>
      <dt>Descuentos</dt>
      <dd className="text-right tabular-nums">{formatPesos(quote.discount_total)}</dd>
      {quote.taxes.map((tax) => (
        <div key={tax.tax_rate} className="contents">
          <dt>IVA {formatRate(tax.tax_rate)}</dt>
          <dd className="text-right tabular-nums">{formatPesos(tax.tax)}</dd>
        </div>
      ))}
      <dt className="font-semibold">Total</dt>
      <dd className="text-right font-semibold tabular-nums">{formatPesos(quote.total)}</dd>
    </dl>
  );
}

export function Conditions({ quote }: { readonly quote: PublicQuote }): JSX.Element {
  const rows: [string, string][] = [
    ['Forma de pago', quote.conditions.payment_terms],
    ['Plazo de entrega', quote.conditions.delivery_terms],
  ];
  if (quote.conditions.warranty !== null) rows.push(['Garantía', quote.conditions.warranty]);
  if (quote.notes !== null) rows.push(['Notas', quote.notes]);
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt className="text-xs text-muted-foreground">{term}</dt>
          <dd className="text-sm whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Lo que el cliente puede hacer o lo que ya pasó, en una frase. */
export function stateMessage(quote: PublicQuote): string {
  if (quote.state === 'accepted') {
    return `La aceptó ${quote.responded_by ?? ''} el ${quote.responded_at === null ? '' : formatDateTime(quote.responded_at)}. Gracias.`;
  }
  if (quote.state === 'rejected') return 'Usted rechazó esta cotización. Gracias por responder.';
  if (quote.state === 'expired') {
    return `Esta cotización venció el ${formatDate(quote.valid_until)} y ya no puede aceptarse. Pida una nueva a quien se la envió.`;
  }
  if (quote.state === 'replaced') {
    return 'Hay una versión más reciente de esta cotización. Use el enlace del correo más reciente.';
  }
  return `Puede aceptarla o rechazarla hasta el ${formatDate(quote.valid_until)} (hora de Colombia).`;
}
