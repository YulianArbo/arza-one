'use client';

import type { InvoiceSummary } from '@arza/contracts';
import { Badge, FactList } from '@arza/ui';
import type { JSX } from 'react';

import { CodeConfirmation } from '../../components/code-confirmation';
import { formatPesos } from '../crm/labels';
import { RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import { ApproveInvoiceButton } from './invoice-request-form';
import { FiscalInvoiceForm } from './invoice-fiscal-form';
import { CreditNoteForm, PaymentForm } from './invoice-settlement-forms';
import { InvoiceSupports } from './invoice-supports';
import { VoidInvoiceForm } from './invoice-void-form';

const STATUSES = {
  requested: 'Solicitada',
  approved: 'Aprobada',
  issued: 'Emitida',
  partially_paid: 'Pago parcial',
  paid: 'Pagada',
  voided: 'Anulada',
} satisfies Record<InvoiceSummary['status'], string>;

const TONES = {
  requested: 'warning',
  approved: 'info',
  issued: 'info',
  partially_paid: 'warning',
  paid: 'success',
  voided: 'neutral',
} as const satisfies Record<InvoiceSummary['status'], string>;

/** Los valores que ya tiene: los fiscales aparecen cuando se registra el documento emitido. */
function amounts(invoice: InvoiceSummary) {
  const { total, balance, fiscal_number: number } = invoice;
  return [
    { label: 'Solicitado', value: formatPesos(invoice.requested_amount) },
    ...(total === null ? [] : [{ label: 'Total fiscal', value: formatPesos(total) }]),
    ...(balance === null ? [] : [{ label: 'Saldo', value: formatPesos(balance) }]),
    ...(number === null ? [] : [{ label: 'Número', value: number }]),
  ];
}

export function invoiceRow(invoice: InvoiceSummary): HrRow {
  return {
    code: invoice.code,
    title: invoice.party.name,
    detail:
      invoice.balance === null
        ? `Solicitado: ${formatPesos(invoice.requested_amount)}`
        : `Saldo: ${formatPesos(invoice.balance)}`,
    status: <Badge tone={TONES[invoice.status]}>{STATUSES[invoice.status]}</Badge>,
    mark: invoice.status,
    content: (
      <>
        <FactList facts={amounts(invoice)} />
        <InvoiceActions invoice={invoice} />
      </>
    ),
  };
}

function InvoiceActions({ invoice }: { readonly invoice: InvoiceSummary }): JSX.Element {
  const permissions = usePermissions();
  return (
    <RowActions>
      <InvoiceSupports invoice={invoice} />
      {invoice.status === 'requested' ? <ApproveInvoiceButton invoice={invoice} /> : null}
      {invoice.status === 'approved' ? <FiscalAction invoice={invoice} /> : null}
      {invoice.status === 'issued' || invoice.status === 'partially_paid' ? (
        <PaymentAction invoice={invoice} />
      ) : null}
      {['issued', 'partially_paid', 'paid'].includes(invoice.status) ? (
        <CreditAction invoice={invoice} />
      ) : null}
      {['requested', 'approved'].includes(invoice.status) &&
      permissions.can('finance.invoice.void') ? (
        <VoidAction invoice={invoice} />
      ) : null}
    </RowActions>
  );
}

function VoidAction({ invoice }: { readonly invoice: InvoiceSummary }): JSX.Element {
  return (
    <RecordDialog
      triggerLabel="Anular"
      title={`Anular ${invoice.code}`}
      description="La solicitud quedará anulada; una factura emitida se corrige con nota crédito."
      variant="outline"
    >
      {(close) => (
        <CodeConfirmation code={invoice.code}>
          <VoidInvoiceForm invoice={invoice} onDone={close} />
        </CodeConfirmation>
      )}
    </RecordDialog>
  );
}

function FiscalAction({ invoice }: { readonly invoice: InvoiceSummary }): JSX.Element {
  return (
    <RecordDialog
      triggerLabel="Registrar factura fiscal"
      title={`Registrar ${invoice.code}`}
      description="Registre los datos del documento emitido en el software fiscal."
      size="sm"
    >
      {(close) => <FiscalInvoiceForm invoice={invoice} onDone={close} />}
    </RecordDialog>
  );
}

function PaymentAction({ invoice }: { readonly invoice: InvoiceSummary }): JSX.Element {
  return (
    <RecordDialog
      triggerLabel="Registrar recaudo"
      title={`Recaudo de ${invoice.code}`}
      description="Aplique un pago recibido a esta factura."
      size="sm"
    >
      {(close) => <PaymentForm invoice={invoice} onDone={close} />}
    </RecordDialog>
  );
}

function CreditAction({ invoice }: { readonly invoice: InvoiceSummary }): JSX.Element {
  return (
    <RecordDialog
      triggerLabel="Nota crédito"
      title={`Nota crédito de ${invoice.code}`}
      description="Registre la nota crédito emitida y su soporte fiscal."
      variant="outline"
    >
      {(close) => <CreditNoteForm invoice={invoice} onDone={close} />}
    </RecordDialog>
  );
}
