'use client';

import type { QuoteDetail } from '@arza/contracts';
import {
  Alert,
  AlertDescription,
  Badge,
  FactList,
  HighlightCard,
  SectionTabs,
  type SectionTab,
} from '@arza/ui';
import type { JSX, ReactNode } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { BackToList, RecordPath, RecordState } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, type HrRow } from '../hr/hr-block';
import { partyPath } from '../parties/labels';
import { factLink, FactsCard, type Fact } from './crm-facts';
import {
  CRM_PATHS,
  formatPesos,
  formatRate,
  QUOTE_STATUS_TONES,
  QUOTE_STATUSES,
  SERVICE_UNITS,
} from './labels';
import { useQuote } from './queries';
import { QuoteActions } from './quote-actions';

// Ficha de la cotización (B23, numeral 16.3): estado, acciones permitidas, ítems y totales,
// condiciones, aprobación, envío, la evidencia de la respuesta del cliente y sus versiones.

interface Props {
  readonly quote: QuoteDetail;
}

function factsOf(quote: QuoteDetail): Fact[] {
  const facts: Fact[] = [
    ['Cliente', factLink(partyPath(quote.party.id), quote.party.name)],
    ['Oportunidad', factLink(CRM_PATHS.opportunity(quote.opportunity.id), quote.opportunity.title)],
    ['Válida hasta', formatDate(quote.valid_until)],
    ['Elaboró', quote.author?.name ?? '—'],
    ['Creada', formatDateTime(quote.created_at)],
  ];
  if (quote.recipient !== null) {
    facts.push(['Enviada a', `${quote.recipient.name} · ${quote.recipient.email}`]);
  }
  if (quote.sent_at !== null) facts.push(['Enviada', formatDateTime(quote.sent_at)]);
  return facts;
}

/** Lo que está pasando y lo que sigue, en una frase. */
function statusMessage(quote: QuoteDetail): string | null {
  if (quote.status === 'in_approval') {
    return `Un descuento (${formatRate(quote.approval.largest_discount)}) pasa el tope de ${formatRate(quote.approval.discount_cap ?? '0')}: la Dirección debe aprobarla en Mis tareas o en esta ficha.`;
  }
  if (quote.status === 'draft' && quote.approval.note !== null) {
    return `La Dirección la devolvió: «${quote.approval.note}». Corríjala y vuelva a pedir el envío.`;
  }
  if (quote.pdf.status === 'pending') return 'Preparando el PDF. En unos segundos podrá enviarla.';
  if (quote.status === 'sent' && quote.email_sent_at === null) {
    return 'Enviando el correo con el enlace al cliente…';
  }
  if (quote.status === 'superseded') return 'Esta versión fue reemplazada por una más reciente.';
  return null;
}

function TotalsList({ quote }: Props): JSX.Element {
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

const ITEM_VALUES = ['Cantidad', 'Valor unitario', 'Desc.', 'IVA', 'Total'];

type QuoteItem = QuoteDetail['items'][number];

function itemValues(item: QuoteItem): readonly string[] {
  return [
    formatRate(item.quantity).replace(' %', ''),
    formatPesos(item.unit_price),
    formatRate(item.discount_percent),
    formatRate(item.tax_rate),
    formatPesos(item.line_total),
  ];
}

function unitOf(item: QuoteItem): string {
  return `${SERVICE_UNITS[item.unit]}${item.service === null ? '' : ` · ${item.service.code}`}`;
}

function itemCells(item: QuoteItem): readonly ReactNode[] {
  return [
    item.position,
    <div key="descripcion">
      {item.description}
      <span className="block text-xs text-muted-foreground">{unitOf(item)}</span>
    </div>,
    ...itemValues(item).map((value, index) => (
      <span key={ITEM_VALUES[index]} className="tabular-nums">
        {value}
      </span>
    )),
  ];
}

/** El mismo ítem en el celular. */
function itemRow(item: QuoteItem): HrRow {
  const values = itemValues(item);
  return {
    code: String(item.position),
    title: item.description,
    detail: `${unitOf(item)} · ${formatPesos(item.line_total)}`,
    content: (
      <FactList facts={ITEM_VALUES.map((label, index) => ({ label, value: values[index] }))} />
    ),
  };
}

function ItemsCard({ quote }: Props): JSX.Element {
  return (
    <HrBlock id="items" title="Ítems">
      <RecordTable
        label="Ítems de la cotización"
        headers={['#', 'Descripción', ...ITEM_VALUES]}
        items={quote.items}
        keyOf={(item) => item.id}
        cellsOf={itemCells}
        rowOf={itemRow}
      />
      <TotalsList quote={quote} />
    </HrBlock>
  );
}

function conditionsOf(quote: QuoteDetail): Fact[] {
  const facts: Fact[] = [
    ['Forma de pago', quote.conditions.payment_terms],
    ['Plazo de entrega', quote.conditions.delivery_terms],
    ['Garantía', quote.conditions.warranty ?? '—'],
  ];
  if (quote.notes !== null) facts.push(['Notas', quote.notes]);
  if (quote.approval.decided_by !== null && quote.approval.decided_at !== null) {
    facts.push([
      'Decisión de la Dirección',
      `${quote.approval.decided_by.name} · ${formatDateTime(quote.approval.decided_at)}`,
    ]);
  }
  return facts;
}

function evidenceOf(response: NonNullable<QuoteDetail['response']>): Fact[] {
  return [
    ['Respuesta', response.decision === 'accepted' ? 'Aceptada' : 'Rechazada'],
    ['Fecha y hora', formatDateTime(response.at)],
    ['Quién respondió', response.by_name ?? '—'],
    ['Motivo', response.reason ?? '—'],
    ['Dirección IP', response.ip ?? '—'],
    ['Navegador', response.user_agent ?? '—'],
    [
      'Huella del PDF (SHA-256)',
      <code key="huella" className="break-all text-xs">
        {response.pdf_sha256 ?? '—'}
      </code>,
    ],
  ];
}

function VersionsCard({ quote }: Props): JSX.Element {
  return (
    <HighlightCard title="Versiones">
      <ul className="flex flex-col gap-2 text-sm">
        {quote.versions.map((version) => (
          <li key={version.id} className="flex flex-wrap items-center gap-2">
            {version.id === quote.id ? (
              <span className="font-medium">Versión {version.version_number} (esta)</span>
            ) : (
              factLink(CRM_PATHS.quote(version.id), `Versión ${String(version.version_number)}`)
            )}
            <Badge tone={QUOTE_STATUS_TONES[version.status]}>
              {QUOTE_STATUSES[version.status]}
            </Badge>
            <span className="tabular-nums text-muted-foreground">{formatPesos(version.total)}</span>
          </li>
        ))}
      </ul>
    </HighlightCard>
  );
}

/** Lo que recorre una cotización; rechazada, vencida o reemplazada se sale del camino. */
const QUOTE_PATH = ['draft', 'in_approval', 'approved', 'sent', 'accepted'] as const;

function tabsOf(quote: QuoteDetail): readonly SectionTab[] {
  const { response } = quote;
  const facts = (id: string, label: string, title: string, list: readonly Fact[]): SectionTab => ({
    id,
    label,
    content: () => <FactsCard title={title} facts={list} />,
  });
  return [
    facts('datos', 'Datos', 'Datos de la cotización', factsOf(quote)),
    { id: 'items', label: 'Ítems', content: () => <ItemsCard quote={quote} /> },
    facts('condiciones', 'Condiciones', 'Condiciones', conditionsOf(quote)),
    ...(response === null
      ? []
      : [
          facts(
            'respuesta',
            'Respuesta del cliente',
            'Evidencia de la respuesta del cliente',
            evidenceOf(response),
          ),
        ]),
    { id: 'versiones', label: 'Versiones', content: () => <VersionsCard quote={quote} /> },
  ];
}

function QuoteState({ quote }: Props): JSX.Element {
  const message = statusMessage(quote);
  return (
    <RecordState>
      <RecordPath path={QUOTE_PATH} labels={QUOTE_STATUSES} status={quote.status} />
      {message === null ? null : (
        <Alert tone={quote.status === 'in_approval' ? 'warning' : 'info'}>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
      <QuoteActions quote={quote} />
    </RecordState>
  );
}

function Detail({ quote }: Props): JSX.Element {
  return (
    <>
      <PageHeader
        eyebrow={<BackToList href={CRM_PATHS.quotes} label="Volver a las cotizaciones" />}
        title={`${quote.code} · versión ${String(quote.version_number)}`}
        description={`Cotización para ${quote.party.name}`}
        status={
          <Badge tone={QUOTE_STATUS_TONES[quote.status]}>{QUOTE_STATUSES[quote.status]}</Badge>
        }
      />
      <QuoteState quote={quote} />
      <SectionTabs label={`Ficha de ${quote.code}`} tabs={tabsOf(quote)} />
    </>
  );
}

export function QuoteDetailPanel({ id }: { readonly id: string }): JSX.Element {
  const quote = useQuote(id);
  return (
    <div className="flex flex-col gap-5">
      <QueryState query={quote} loadingLabel="Cargando la cotización">
        {(data) => <Detail quote={data} />}
      </QueryState>
    </div>
  );
}
