'use client';

import {
  invoiceDetailEnvelopeSchema,
  type InvoiceDetail,
  type InvoiceSummary,
} from '@arza/contracts';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { SupportButton } from '../files/support-button';
import { RecordDialog } from '../organization/record-dialog';
import { useLedgerQuery } from './ledger-ui';

interface Support {
  readonly path: string;
  readonly text: string;
}

/** La factura fiscal, sus notas crédito y los recaudos que tienen soporte. */
function supportsOf(invoice: InvoiceDetail): Support[] {
  const path = `/v1/finance/invoices/${invoice.id}`;
  return [
    { path: `${path}/fiscal-document`, text: `Factura ${invoice.fiscal_number ?? invoice.code}` },
    ...invoice.credit_notes.map((note) => ({
      path: `${path}/credit-notes/${note.id}`,
      text: `Nota crédito ${note.fiscal_number}`,
    })),
    ...invoice.payments
      .filter((payment) => payment.support_file_id !== null)
      .map((payment) => ({
        path: `${path}/payments/${payment.id}`,
        text: `Recaudo del ${formatDate(payment.paid_on)} por ${formatPesos(payment.amount)}`,
      })),
  ];
}

function SupportList({ invoice }: { readonly invoice: InvoiceSummary }): JSX.Element {
  const path = `/v1/finance/invoices/${invoice.id}`;
  const detail = useLedgerQuery(path, invoiceDetailEnvelopeSchema);
  return (
    <QueryState query={detail} loadingLabel="Cargando los soportes">
      {({ data }) => (
        <ul className="divide-y rounded-xl border">
          {supportsOf(data).map((support) => (
            <li
              key={support.path}
              className="flex flex-wrap items-center justify-between gap-3 p-3"
            >
              <span>{support.text}</span>
              <SupportButton path={support.path} context={support.text} />
            </li>
          ))}
        </ul>
      )}
    </QueryState>
  );
}

export function InvoiceSupports(props: { readonly invoice: InvoiceSummary }): JSX.Element | null {
  const { invoice } = props;
  if (invoice.fiscal_file_id === null) return null;
  return (
    <RecordDialog
      triggerLabel="Ver soportes"
      triggerAriaLabel={`Ver soportes de ${invoice.code}`}
      title={`Soportes de ${invoice.code}`}
      description="Factura fiscal, notas crédito y recaudos. Cada apertura queda en la auditoría."
      variant="outline"
    >
      {() => <SupportList invoice={invoice} />}
    </RecordDialog>
  );
}
