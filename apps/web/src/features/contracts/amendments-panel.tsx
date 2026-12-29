'use client';

import {
  downloadLinkResponseSchema,
  IN_FORCE_STATUSES,
  type Amendment,
  type ContractDetail,
} from '@arza/contracts';
import { Badge, Button, EmptyState } from '@arza/ui';
import { FilePlus2 } from 'lucide-react';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { formatPesos } from '../crm/labels';
import { HrRows, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { save } from '../reports/save-file';
import { usePermissions } from '../session/permissions';
import { SignaturesPanel } from '../signatures/signatures-panel';
import { ProposeForm } from './amendment-form';
import { NoteForm } from './decision-forms';
import { AMENDMENT_KINDS, AMENDMENT_STATUSES, AMENDMENT_TONES } from './labels';
import { useContractAction } from './queries';
import { SignatureForm } from './signature-form';

// Otrosíes y prórrogas (B24, ficha 17.7). El otrosí lo aprueba la Dirección; tiene su PDF y rige
// cuando se registra su copia firmada, que cambia la fecha de fin o el valor del contrato.

interface Props {
  readonly contract: ContractDetail;
}

interface AmendmentProps extends Props {
  readonly amendment: Amendment;
}

function useAmendmentStep(props: AmendmentProps, action: string, onDone?: () => void) {
  const api = useApiClient();
  const base = `/v1/contracts/${props.contract.id}/amendments/${props.amendment.id}`;
  return useContractAction<object>(
    (body, csrfToken) =>
      api.post(`${base}/actions/${action}`, { body, version: props.amendment.version, csrfToken }),
    onDone,
  );
}

function DownloadAmendment(props: AmendmentProps & { readonly signed: boolean }): JSX.Element {
  const api = useApiClient();
  const base = `/v1/contracts/${props.contract.id}/amendments/${props.amendment.id}`;
  const download = useContractAction<undefined>(async (_args, csrfToken) => {
    const link = await api.post(`${base}/pdf`, {
      body: { document: props.signed ? 'signed' : 'generated' },
      schema: downloadLinkResponseSchema,
      csrfToken,
    });
    const suffix = props.signed ? '-firmado' : '';
    save({
      fileName: `${props.amendment.code}${suffix}.pdf`,
      content: await api.fetchFile(link.url),
    });
  });
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={download.pending}
      onClick={() => {
        download.execute(undefined);
      }}
    >
      {props.signed ? 'Copia firmada' : 'PDF'}
    </Button>
  );
}

function ApproveAmendment(props: AmendmentProps): JSX.Element {
  const approve = useAmendmentStep(props, 'approve');
  return (
    <>
      <Button
        type="button"
        size="sm"
        disabled={approve.pending}
        onClick={() => {
          approve.execute({ comment: null });
        }}
      >
        Aprobar
      </Button>
      {approve.error === null ? null : <FormError error={approve.error} />}
      {approve.dialog}
    </>
  );
}

function ReturnAmendment(props: AmendmentProps & { readonly onDone: () => void }): JSX.Element {
  const back = useAmendmentStep(props, 'return', props.onDone);
  return (
    <NoteForm
      action={back}
      spec={{
        idPrefix: 'devolver-otrosi',
        textField: 'comment',
        textLabel: 'Por qué se devuelve',
        submitLabel: 'Devolver',
        pendingLabel: 'Devolviendo…',
      }}
    />
  );
}

function SignAmendment(props: AmendmentProps & { readonly onDone: () => void }): JSX.Element {
  const sign = useAmendmentStep(props, 'register-signature', props.onDone);
  return <SignatureForm action={sign} />;
}

function AmendmentActions(props: AmendmentProps): JSX.Element {
  const { can } = usePermissions();
  const { amendment } = props;
  const reviewing = amendment.status === 'in_review' && can('contract.approve');
  const signing = amendment.status === 'approved' && amendment.pdf_ready && can('contract.update');
  return (
    <div className="flex flex-wrap items-start gap-2 empty:hidden">
      {reviewing ? <ApproveAmendment {...props} /> : null}
      {reviewing ? (
        <RecordDialog
          triggerLabel="Devolver"
          variant="outline"
          title={`Devolver ${amendment.code}`}
          description="El otrosí no rige; quien lo elaboró crea otro."
        >
          {(close) => <ReturnAmendment {...props} onDone={close} />}
        </RecordDialog>
      ) : null}
      {signing ? (
        <RecordDialog
          triggerLabel="Registrar la firma"
          variant="primary"
          title={`Firma de ${amendment.code}`}
          description="Con la copia firmada, el otrosí rige y cambia el contrato."
        >
          {(close) => <SignAmendment {...props} onDone={close} />}
        </RecordDialog>
      ) : null}
      {amendment.pdf_ready ? <DownloadAmendment {...props} signed={false} /> : null}
      {amendment.signed_on === null ? null : <DownloadAmendment {...props} signed />}
    </div>
  );
}

/** Firma electrónica del otrosí aprobado (B25), mientras su contrato está vigente. */
function AmendmentSignatures(props: AmendmentProps): JSX.Element | null {
  const { amendment, contract } = props;
  if (!['approved', 'in_signature', 'signed'].includes(amendment.status)) return null;
  const canPrepare =
    amendment.status === 'approved' &&
    amendment.pdf_ready &&
    IN_FORCE_STATUSES.includes(contract.status);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-primary">Firma electrónica del otrosí</summary>
      <div className="mt-3">
        <SignaturesPanel
          target={{ source: 'amendment', id: amendment.id }}
          canPrepare={canPrepare}
          empty="Envíe el otrosí aprobado a firma electrónica, o registre la copia firmada a mano."
        />
      </div>
    </details>
  );
}

function changesOf(amendment: Amendment): string {
  const changes = [
    `Rige desde ${formatDate(amendment.effective_on)}`,
    amendment.new_ends_on === null
      ? null
      : `Nueva fecha de fin: ${formatDate(amendment.new_ends_on)}`,
    amendment.new_value === null ? null : `Nuevo valor: ${formatPesos(amendment.new_value)}`,
  ];
  return changes.filter((line) => line !== null).join(' · ');
}

function amendmentRow(props: AmendmentProps): HrRow {
  const { amendment } = props;
  return {
    code: amendment.code,
    title: amendment.summary,
    detail: changesOf(amendment),
    status: (
      <span className="flex flex-wrap gap-1.5">
        <Badge tone="neutral">{AMENDMENT_KINDS[amendment.kind]}</Badge>
        <Badge tone={AMENDMENT_TONES[amendment.status]}>
          {AMENDMENT_STATUSES[amendment.status]}
        </Badge>
      </span>
    ),
    mark: amendment.status,
    content: (
      <>
        <p className="whitespace-pre-line">{amendment.body}</p>
        {amendment.decision_note === null ? null : (
          <p>Nota de la Dirección: «{amendment.decision_note}»</p>
        )}
        <AmendmentActions {...props} />
        <AmendmentSignatures {...props} />
      </>
    ),
  };
}

export function AmendmentsPanel({ contract }: Props): JSX.Element {
  const { can } = usePermissions();
  const inForce = IN_FORCE_STATUSES.includes(contract.status);
  return (
    <div className="flex flex-col gap-4">
      {inForce && can('contract.update') ? (
        <div>
          <RecordDialog
            triggerLabel="Proponer un otrosí"
            variant="outline"
            title={`Otrosí de ${contract.code}`}
            description="La Dirección lo revisa; rige cuando se registra la copia firmada."
          >
            {(close) => <ProposeForm contract={contract} onDone={close} />}
          </RecordDialog>
        </div>
      ) : null}
      {contract.amendments.length === 0 ? (
        <EmptyState
          icon={<FilePlus2 />}
          title="Sin otrosíes ni prórrogas"
          description="Los cambios a un contrato vigente se hacen con un otrosí o una prórroga."
        />
      ) : (
        <HrRows
          label="Otrosíes y prórrogas"
          items={contract.amendments}
          empty=""
          initialOpen={contract.amendments[0]?.id}
          keyOf={(amendment) => amendment.id}
          rowOf={(amendment) => amendmentRow({ contract, amendment })}
        />
      )}
    </div>
  );
}
