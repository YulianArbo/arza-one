'use client';

import {
  attachContractDocumentSchema,
  cancelHiringSchema,
  downloadLinkResponseSchema,
  EMPLOYMENT_CONTRACT_STATUS,
  type EmployeeDetail,
} from '@arza/contracts';
import { Badge, Button, FactList } from '@arza/ui';
import { Fragment, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import type { AdminAction } from '../administration/admin-action';
import { formatPesos } from '../crm/labels';
import { NewRecord } from '../finance/ledger-ui';
import { usePermissions } from '../session/permissions';
import { ContractPreparation } from './contract-preparation';
import { HrBlock, RowActions } from './hr-block';
import { useHrAction } from './hr-queries';
import { HrForm } from './hr-form';

// Contrato laboral en la ficha: abrirlo, firmarlo por la empresa, vincular al colaborador y, desde
// B51 (E4), el certificado de evidencias de la firma, lo que falta en la historia laboral antes de
// que la Dirección firme y el PDF de un contrato registrado que no lo tenía.

const STATUS_TONE = {
  preparing: 'info',
  in_signature: 'info',
  signed: 'success',
  cancelled: 'neutral',
  registered: 'success',
} as const;

/** Un contrato que se prepara o que está en firma todavía se puede anular. */
const PENDING: readonly string[] = ['preparing', 'in_signature'];

type ContractView = NonNullable<EmployeeDetail['contract']>;

interface ContractActionSet {
  readonly download: AdminAction<undefined, { url: string }>;
  readonly evidence: AdminAction<undefined, { url: string }>;
  readonly sign: AdminAction<undefined, unknown>;
  readonly activate: AdminAction<undefined, unknown>;
}

export function EmployeeContract(props: {
  readonly record: EmployeeDetail;
  readonly contract: ContractView;
}): JSX.Element {
  const { contract } = props;
  return (
    <HrBlock
      card
      id="contract"
      title="Contrato laboral"
      status={
        <Badge tone={STATUS_TONE[contract.status]}>
          {EMPLOYMENT_CONTRACT_STATUS[contract.status]}
        </Badge>
      }
    >
      <FactList
        marks
        facts={[
          ...(contract.envelope_code === null
            ? []
            : [{ label: 'Proceso de firma', value: contract.envelope_code }]),
          { label: 'Banda salarial', value: contract.salary_band_label },
          ...(contract.salary === null
            ? []
            : [{ label: 'Salario', value: formatPesos(contract.salary) }]),
        ]}
      />
      <PendingBeforeSigning contract={contract} />
      {contract.preparation === null ? null : (
        <ContractPreparation
          path={`/v1/hr/employees/${props.record.employee.id}`}
          contract={contract}
          preparation={contract.preparation}
        />
      )}
      <ContractActions record={props.record} contract={contract} />
    </HrBlock>
  );
}

/** Lo que Talento Humano debe completar antes de la firma de la Dirección (decisión 23). */
function PendingBeforeSigning({
  contract,
}: {
  readonly contract: ContractView;
}): JSX.Element | null {
  if (contract.pending_before_signing.length === 0) return null;
  return (
    <div role="status" className="rounded-lg border p-3">
      <p className="font-medium">
        Antes de la firma de la Dirección, Talento Humano debe completar en la historia laboral:
      </p>
      <ul className="list-disc pl-5">
        {contract.pending_before_signing.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** Abre el enlace de descarga firmado en la misma pestaña. */
function openLink({ url }: { readonly url: string }): void {
  window.open(url, '_self');
}

function useContractActions(path: string, version: number): ContractActionSet {
  const api = useApiClient();
  const link = (target: string) => (_: undefined, csrfToken: string) =>
    api.post(`${path}/contract/${target}`, {
      body: {},
      csrfToken,
      schema: downloadLinkResponseSchema,
    });
  return {
    download: useHrAction<undefined, { url: string }>(link('download-link'), openLink),
    evidence: useHrAction<undefined, { url: string }>(link('evidence-link'), openLink),
    sign: useHrAction<undefined>((_, csrfToken) =>
      api.post(`${path}/contract/actions/sign`, { csrfToken, body: { accept: true } }),
    ),
    activate: useHrAction<undefined>((_, csrfToken) =>
      api.post(`${path}/actions/activate`, { body: {}, csrfToken, version }),
    ),
  };
}

function ContractActions(props: {
  readonly record: EmployeeDetail;
  readonly contract: ContractView;
}): JSX.Element {
  const { can } = usePermissions();
  const path = `/v1/hr/employees/${props.record.employee.id}`;
  const version = props.record.employee.version;
  const actions = useContractActions(path, version);
  const manages = can('hr.employee.manage');
  return (
    <>
      <RowActions>
        <CancelHiring
          path={path}
          version={version}
          allowed={
            manages &&
            props.record.employee.status === 'pending' &&
            PENDING.includes(props.contract.status)
          }
        />
        <AttachContractPdf
          path={path}
          contract={props.contract}
          allowed={manages && props.contract.status === 'registered'}
        />
        <ContractButtons
          contract={props.contract}
          activates={manages && props.record.employee.status === 'pending'}
          actions={actions}
        />
      </RowActions>
      <ContractFeedback actions={Object.values(actions)} />
    </>
  );
}

function ContractButtons(props: {
  readonly contract: ContractView;
  readonly activates: boolean;
  readonly actions: ContractActionSet;
}): JSX.Element {
  const { contract, actions } = props;
  const canSign = contract.my_turn && contract.pending_before_signing.length === 0;
  return (
    <>
      {contract.document_available ? (
        <ActionButton label="Abrir contrato" variant="outline" action={actions.download} />
      ) : null}
      {contract.evidence_available ? (
        <ActionButton
          label="Certificado de evidencias"
          variant="outline"
          action={actions.evidence}
        />
      ) : null}
      {canSign ? (
        <ActionButton label="Confirmar y firmar por la empresa" action={actions.sign} />
      ) : null}
      {props.activates && contract.status === 'signed' ? (
        <ActionButton label="Vincular colaborador" action={actions.activate} />
      ) : null}
    </>
  );
}

function ActionButton(props: {
  readonly label: string;
  readonly variant?: 'outline';
  readonly action: AdminAction<undefined, unknown>;
}): JSX.Element {
  return (
    <Button
      type="button"
      variant={props.variant}
      pending={props.action.pending}
      failed={props.action.error !== null}
      disabled={props.action.pending}
      onClick={() => {
        props.action.execute(undefined);
      }}
    >
      {props.label}
    </Button>
  );
}

/** PDF de un contrato registrado que no lo tenía (decisión 24). */
function AttachContractPdf(props: {
  readonly path: string;
  readonly contract: ContractView;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  return (
    <NewRecord
      allowed={props.allowed && !props.contract.document_available}
      label="Adjuntar contrato en PDF"
      title="Adjuntar contrato en PDF"
      description="Queda como el documento del contrato y como el soporte del ítem 13 de la historia laboral."
    >
      {(close) => (
        <HrForm
          fields={[]}
          attachment={{
            key: 'file_id',
            label: 'Contrato firmado en PDF',
            accept: 'application/pdf',
          }}
          schema={attachContractDocumentSchema}
          run={(body, csrfToken) =>
            api.put(`${props.path}/contract/document`, {
              body,
              csrfToken,
              version: props.contract.version,
            })
          }
          label="Adjuntar"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

function CancelHiring(props: {
  readonly path: string;
  readonly version: number;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  return (
    <NewRecord
      allowed={props.allowed}
      variant="outline"
      label="Anular vinculación"
      title="Anular vinculación"
      description="Puede preparar otro contrato para la misma candidatura."
    >
      {(close) => (
        <HrForm
          fields={[{ key: 'reason', label: 'Motivo' }]}
          schema={cancelHiringSchema}
          run={(body, csrfToken) =>
            api.post(`${props.path}/actions/cancel-hiring`, {
              body,
              csrfToken,
              version: props.version,
            })
          }
          label="Anular vinculación"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

function ContractFeedback(props: {
  readonly actions: readonly AdminAction<undefined, unknown>[];
}): JSX.Element {
  return (
    <>
      {props.actions.map((action, index) =>
        action.error === null ? null : <FormError key={index} error={action.error} />,
      )}
      {props.actions.map((action, index) => (
        <Fragment key={index}>{action.dialog}</Fragment>
      ))}
    </>
  );
}
