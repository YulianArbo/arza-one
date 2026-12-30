'use client';

import type { PortalInvoice } from '@arza/contracts';
import { Badge, Button, EmptyState, FactList } from '@arza/ui';
import { ReceiptText } from 'lucide-react';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { HrBlock, HrRows, type HrRow } from '../hr/hr-block';
import { usePortalDownload, usePortalInvoices } from './portal-queries';

const STATUS_LABELS: Readonly<Record<PortalInvoice['status'], string>> = {
  requested: 'Solicitada',
  approved: 'Aprobada',
  issued: 'Emitida',
  partially_paid: 'Pago parcial',
  paid: 'Pagada',
  voided: 'Anulada',
};

const STATUS_TONES = {
  requested: 'neutral',
  approved: 'neutral',
  issued: 'info',
  partially_paid: 'warning',
  paid: 'success',
  voided: 'destructive',
} as const;

function InvoiceDownload({ invoice }: { readonly invoice: PortalInvoice }): JSX.Element {
  const download = usePortalDownload();
  return (
    <div className="flex flex-col items-start gap-2">
      {download.error === null ? null : <FormError error={download.error} />}
      <Button
        type="button"
        action="Descargar factura"
        pending={download.pending}
        failed={download.error !== null}
        disabled={download.pending}
        aria-label={`Descargar factura ${invoice.fiscal_number}`}
        onClick={() => {
          download.execute({
            path: `/v1/portal/invoices/${invoice.id}/link`,
            fileName: `${invoice.fiscal_number}.pdf`,
          });
        }}
      >
        {download.pending ? 'Preparando…' : 'Descargar factura'}
      </Button>
      {download.dialog}
    </div>
  );
}

function invoiceRow(invoice: PortalInvoice): HrRow {
  return {
    title: `Factura ${invoice.fiscal_number}`,
    detail: `${formatPesos(invoice.total)} · vence el ${formatDate(invoice.due_date)}`,
    status: <Badge tone={STATUS_TONES[invoice.status]}>{STATUS_LABELS[invoice.status]}</Badge>,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Código', value: invoice.code },
            { label: 'Emitida', value: formatDate(invoice.issue_date) },
            { label: 'Vence', value: formatDate(invoice.due_date) },
            { label: 'Total', value: formatPesos(invoice.total) },
            ...(invoice.fiscal_uuid === null
              ? []
              : [{ label: 'Identificador fiscal', value: invoice.fiscal_uuid }]),
          ]}
        />
        <InvoiceDownload invoice={invoice} />
        {invoice.credit_notes.map((note) => (
          <CreditNoteRow key={note.id} invoiceId={invoice.id} note={note} />
        ))}
      </>
    ),
  };
}

function CreditNoteRow({
  invoiceId,
  note,
}: {
  readonly invoiceId: string;
  readonly note: PortalInvoice['credit_notes'][number];
}): JSX.Element {
  const download = usePortalDownload();
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>
        Nota crédito {note.fiscal_number} · {formatDate(note.issue_date)} ·{' '}
        {formatPesos(note.amount)}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        action="Descargar nota crédito"
        pending={download.pending}
        failed={download.error !== null}
        disabled={download.pending}
        aria-label={`Descargar nota crédito ${note.fiscal_number}`}
        onClick={() => {
          download.execute({
            path: `/v1/portal/invoices/${invoiceId}/credit-notes/${note.id}/link`,
            fileName: `${note.fiscal_number}.pdf`,
          });
        }}
      >
        Descargar nota crédito
      </Button>
      {download.error === null ? null : <FormError error={download.error} />}
      {download.dialog}
    </div>
  );
}

export function PortalInvoicesPage(): JSX.Element {
  const invoices = usePortalInvoices();
  return (
    <>
      <PageHeader
        title="Facturas"
        description="Facturas emitidas a su empresa y sus soportes fiscales."
      />
      <QueryState query={invoices} loadingLabel="Cargando sus facturas">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              icon={<ReceiptText />}
              title="Aún no hay facturas emitidas"
              description="Aquí aparecerán sus facturas cuando el equipo registre el documento fiscal."
            />
          ) : (
            <HrBlock id="facturas" title="Sus facturas">
              <HrRows
                label="Facturas"
                items={data.data}
                empty=""
                keyOf={(invoice) => invoice.id}
                rowOf={invoiceRow}
              />
            </HrBlock>
          )
        }
      </QueryState>
    </>
  );
}
