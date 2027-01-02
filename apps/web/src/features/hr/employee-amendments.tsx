'use client';

import {
  cancelContractAmendmentSchema,
  CONTRACT_AMENDMENT_KINDS,
  CONTRACT_AMENDMENT_STATUS,
  contractAmendmentListResponseSchema,
  WORK_MODES,
  type ContractAmendment,
  type ContractAmendmentKind,
  type ContractAmendmentTerms,
  type EmployeeDetail,
} from '@arza/contracts';
import { Badge, Button } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import type { AdminAction } from '../administration/admin-action';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { NewRecord } from '../finance/ledger-ui';
import { DocumentButtons } from '../files/document-buttons';
import { usePermissions } from '../session/permissions';
import { PrepareAmendment } from './amendment-forms';
import { DOCUMENT_TEXT, RefreshButton, SendReviewed } from './contract-preparation';
import { HrBlock, HrRows, RowActions, type HrRow } from './hr-block';
import { HrForm } from './hr-form';
import { useHrAction, useHrQuery } from './hr-queries';

// Prórrogas y otrosíes del contrato laboral en la ficha (B51, E4.2). Talento Humano los prepara y
// los anula mientras siguen en firma; la Dirección firma por la empresa; el colaborador ve los
// suyos ya firmados y abre su PDF (decisión 30).

/** Todavía no están firmados: se pueden anular. */
const UNSIGNED: readonly string[] = ['preparing', 'in_signature'];
const OPEN: readonly string[] = [...UNSIGNED, 'signed'];
const SIGNED_CONTRACTS: readonly string[] = ['signed', 'registered'];

function pathOf(employeeId: string): string {
  return `/v1/hr/employees/${employeeId}/contract/amendments`;
}

/** El cambio en palabras: «Terminación 30/06/2027», «Cargo …, banda …, $…», «Modalidad …». */
function termsText(kind: ContractAmendmentKind, terms: ContractAmendmentTerms): string {
  if (kind === 'extension') return `Terminación ${formatDate(terms.ends_on)}`;
  if (kind === 'work_mode') {
    return `Modalidad ${terms.work_mode === null ? '—' : WORK_MODES[terms.work_mode]}`;
  }
  const salary = terms.salary === null ? '' : ` · ${formatPesos(terms.salary)}`;
  return `${terms.position?.name ?? 'Cargo'} · banda ${terms.salary_band_label ?? '—'}${salary}`;
}

function AmendmentNotes({ row }: { readonly row: ContractAmendment }): JSX.Element {
  return (
    <>
      {row.previous_terms === null ? null : <p>Antes: {termsText(row.kind, row.previous_terms)}</p>}
      {row.status === 'in_signature' ? (
        <p>
          Firma antes del {formatDate(row.sign_by)}:{' '}
          {row.signers.map(({ name, status }) => `${name} (${signerLabel(status)})`).join(', ')}
        </p>
      ) : null}
      {row.preparation === null ? null : (
        <p>
          Formato oficial {row.preparation.format_code}. {DOCUMENT_TEXT[row.preparation.document]}
        </p>
      )}
      {row.closed_reason === null ? null : <p>{row.closed_reason}</p>}
    </>
  );
}

function signerLabel(status: ContractAmendment['signers'][number]['status']): string {
  const labels = {
    waiting: 'en espera',
    pending: 'pendiente',
    signed: 'firmó',
    rejected: 'rechazó',
  };
  return labels[status];
}

function useSign(path: string): AdminAction<undefined, unknown> {
  const api = useApiClient();
  return useHrAction<undefined>((_, csrfToken) =>
    api.post(`${path}/actions/sign`, { csrfToken, body: { accept: true } }),
  );
}

function ActionButton(props: {
  readonly label: string;
  readonly ariaLabel: string;
  readonly action: AdminAction<undefined, unknown>;
}): JSX.Element {
  return (
    <Button
      type="button"
      size="sm"
      aria-label={props.ariaLabel}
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

function CancelAmendment(props: {
  readonly path: string;
  readonly row: ContractAmendment;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  return (
    <NewRecord
      allowed={props.allowed && UNSIGNED.includes(props.row.status)}
      variant="outline"
      label="Anular"
      ariaLabel={`Anular ${props.row.code}`}
      title={`Anular ${props.row.code}`}
      description="Se cancela, con su firma pendiente si ya la tenía. Puede preparar otra modificación."
    >
      {(close) => (
        <HrForm
          fields={[{ key: 'reason', label: 'Motivo' }]}
          schema={cancelContractAmendmentSchema}
          run={(body, csrfToken) =>
            api.post(`${props.path}/actions/cancel`, {
              body,
              csrfToken,
              version: props.row.version,
            })
          }
          label="Anular"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

function RowButtons(props: {
  readonly path: string;
  readonly row: ContractAmendment;
  readonly sign: AdminAction<undefined, unknown>;
}): JSX.Element {
  const { row, sign } = props;
  return (
    <>
      {row.document_available ? (
        <DocumentButtons
          path={`${props.path}/download-link`}
          viewLabel="Abrir documento"
          context={row.code}
        />
      ) : null}
      {row.evidence_available ? (
        <DocumentButtons
          path={`${props.path}/evidence-link`}
          viewLabel="Ver certificado de evidencias"
          downloadLabel="Descargar certificado de evidencias"
          context={row.code}
        />
      ) : null}
      {row.my_turn ? (
        <ActionButton
          label="Confirmar y firmar por la empresa"
          ariaLabel={`Confirmar y firmar por la empresa: ${row.code}`}
          action={sign}
        />
      ) : null}
    </>
  );
}

/** El otrosí generado: actualizar mientras se arma el PDF y, revisado, enviarlo a firma. */
function PreparingButtons(props: {
  readonly path: string;
  readonly row: ContractAmendment;
}): JSX.Element {
  const { code, version, preparation } = props.row;
  return (
    <>
      {preparation?.document === 'pending' ? <RefreshButton /> : null}
      <SendReviewed
        path={props.path}
        version={version}
        title={`Enviar ${code} a firma`}
        ariaLabel={`Revisar y enviar a firma: ${code}`}
        allowed={preparation?.document === 'ready'}
      />
    </>
  );
}

interface AmendmentProps {
  readonly employeeId: string;
  readonly row: ContractAmendment;
  readonly manages: boolean;
}

function AmendmentContent(props: AmendmentProps): JSX.Element {
  const path = `${pathOf(props.employeeId)}/${props.row.id}`;
  const sign = useSign(path);
  return (
    <>
      <AmendmentNotes row={props.row} />
      <RowActions>
        <RowButtons path={path} row={props.row} sign={sign} />
        {props.manages ? <PreparingButtons path={path} row={props.row} /> : null}
        <CancelAmendment path={path} row={props.row} allowed={props.manages} />
      </RowActions>
      {sign.error === null ? null : <FormError error={sign.error} />}
      {sign.dialog}
    </>
  );
}

const STATUS_TONE: Readonly<
  Record<ContractAmendment['status'], 'info' | 'success' | 'destructive' | 'neutral'>
> = {
  preparing: 'info',
  in_signature: 'info',
  signed: 'success',
  applied: 'success',
  rejected: 'destructive',
  expired: 'destructive',
  cancelled: 'neutral',
};

function amendmentRow(props: AmendmentProps): HrRow {
  const { row } = props;
  const from = row.effective_on === null ? '' : ` · rige desde el ${formatDate(row.effective_on)}`;
  return {
    code: row.code,
    title: CONTRACT_AMENDMENT_KINDS[row.kind],
    detail: `${termsText(row.kind, row.new_terms)}${from}`,
    status: <Badge tone={STATUS_TONE[row.status]}>{CONTRACT_AMENDMENT_STATUS[row.status]}</Badge>,
    mark: `${row.status}:${String(row.version)}`,
    content: <AmendmentContent {...props} />,
  };
}

/** Tipos que Talento Humano puede preparar ahora: ninguno si ya hay una modificación abierta. */
function preparableKinds(record: EmployeeDetail, rows: readonly ContractAmendment[]) {
  const contract = record.contract;
  if (record.employee.status !== 'active' || contract === null) return [];
  if (!SIGNED_CONTRACTS.includes(contract.status)) return [];
  if (rows.some(({ status }) => OPEN.includes(status))) return [];
  const kinds: ContractAmendmentKind[] = ['position_salary', 'work_mode'];
  return contract.type === 'fixed' ? ['extension' as const, ...kinds] : kinds;
}

export function EmployeeAmendments({ record }: { readonly record: EmployeeDetail }): JSX.Element {
  const employeeId = record.employee.id;
  const query = useHrQuery(pathOf(employeeId), contractAmendmentListResponseSchema);
  const manages = usePermissions().can('hr.employee.manage');
  return (
    <HrBlock id="amendments" title="Prórrogas y otrosíes">
      <QueryState query={query} loadingLabel="Cargando prórrogas y otrosíes">
        {({ data }) => (
          <>
            {manages ? (
              <PrepareAmendment record={record} kinds={preparableKinds(record, data)} />
            ) : null}
            <HrRows
              label="Prórrogas y otrosíes"
              items={data}
              // Si le toca firmar, su fila llega abierta: el botón no queda escondido.
              initialOpen={data.find((row) => row.my_turn)?.id}
              empty="No hay prórrogas ni otrosíes del contrato."
              keyOf={(row) => row.id}
              rowOf={(row) => amendmentRow({ employeeId, row, manages })}
            />
          </>
        )}
      </QueryState>
    </HrBlock>
  );
}
