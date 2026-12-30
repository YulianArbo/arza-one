'use client';

import {
  decideTaxParameterRequestSchema,
  type DecideTaxParameterRequest,
  type TaxParameterSummary,
  type TaxParameterVersion,
} from '@arza/contracts';
import { Badge, Button, DialogFooter, TextareaField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { ActionIcon } from '../../lib/ui/action-icon';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { RecordDialog } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import { formatTaxValue, useTaxAction } from './tax-parameter-data';
import { TaxForm } from './tax-parameter-form';

// Un valor por autorizar: su norma y las acciones de quien puede corregirlo, autorizarlo o
// rechazarlo. Quien lo cargó no lo autoriza; el servidor lo exige de nuevo.

interface PendingProps {
  readonly tax: TaxParameterSummary;
  readonly value: TaxParameterVersion;
  readonly taxes: readonly TaxParameterSummary[];
}

function useDecision(value: TaxParameterVersion, onDone?: () => void) {
  const api = useApiClient();
  return useTaxAction<DecideTaxParameterRequest>(
    (body, csrfToken) =>
      api.post(`/v1/finance/tax-parameters/versions/${value.id}/decision`, {
        body,
        version: value.version,
        csrfToken,
      }),
    onDone,
  );
}

function RejectForm(props: {
  readonly value: TaxParameterVersion;
  readonly onDone: () => void;
}): JSX.Element {
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const decision = useDecision(props.value, props.onDone);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const valid = decideTaxParameterRequestSchema.safeParse({ decision: 'reject', note });
        setProblem(valid.success ? null : (valid.error.issues[0]?.message ?? null));
        if (valid.success) decision.execute(valid.data);
      }}
    >
      {decision.error === null ? null : <FormError error={decision.error} />}
      <TextareaField
        id="parametro-motivo"
        label="Motivo"
        required
        value={note}
        error={problem}
        onChange={(event) => {
          setNote(event.target.value);
        }}
      />
      <DialogFooter>
        <SubmitButton
          label="Rechazar valor"
          pendingLabel="Rechazando…"
          pending={decision.pending}
        />
      </DialogFooter>
      {decision.dialog}
    </form>
  );
}

function ApproveButton({ value, name }: { value: TaxParameterVersion; name: string }): JSX.Element {
  const decision = useDecision(value);
  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        aria-label={`Autorizar ${name}`}
        action="Autorizar"
        pending={decision.pending}
        failed={decision.error !== null}
        disabled={decision.pending}
        onClick={() => {
          decision.execute({ decision: 'approve', note: null });
        }}
      >
        <ActionIcon label="Autorizar" />
        {decision.pending ? 'Autorizando…' : 'Autorizar'}
      </Button>
      {decision.error === null ? null : <FormError error={decision.error} />}
      {decision.dialog}
    </div>
  );
}

function Decision({ tax, value }: PendingProps): JSX.Element | null {
  const { can } = usePermissions();
  if (!can('finance.tax_parameter.approve')) return null;
  if (value.mine) {
    return <span className="text-xs text-muted-foreground">Lo autoriza otra persona</span>;
  }
  const name = `${tax.label} desde el ${formatDate(value.valid_from)}`;
  return (
    <>
      {value.tentative ? null : <ApproveButton value={value} name={name} />}
      <RecordDialog
        triggerLabel="Rechazar"
        triggerAriaLabel={`Rechazar ${name}`}
        title={`Rechazar ${tax.label}`}
        description="El valor queda en el historial con su motivo y no rige."
        variant="outline"
      >
        {(close) => <RejectForm value={value} onDone={close} />}
      </RecordDialog>
    </>
  );
}

export function PendingValue(props: PendingProps): JSX.Element {
  const { tax, value } = props;
  const { can } = usePermissions();
  const from = formatDate(value.valid_from);
  return (
    <li className="flex flex-col gap-2 rounded-md border border-border p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold tabular-nums">{formatTaxValue(tax.unit, value.rate)}</span>
        <span>desde el {from}</span>
        <Badge tone="warning">{value.tentative ? 'Por confirmar' : 'Por autorizar'}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {value.legal_basis} Lo cargó {value.created_by?.name ?? 'el sistema'}.
      </p>
      <div className="flex flex-wrap items-start gap-2">
        <Decision {...props} />
        {can('finance.tax_parameter.manage') ? (
          <RecordDialog
            triggerLabel="Corregir"
            triggerAriaLabel={`Corregir ${tax.label} desde el ${from}`}
            title={`Corregir ${tax.label}`}
            description={`Rige desde el ${from}. Después de corregirlo lo autoriza otra persona.`}
            variant="outline"
          >
            {(close) => (
              <TaxForm taxes={props.taxes} initialKey={tax.key} correcting={value} onDone={close} />
            )}
          </RecordDialog>
        ) : null}
      </div>
    </li>
  );
}
