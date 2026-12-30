'use client';

import {
  ACTION_ORIGINS,
  ACTION_STATUSES,
  ACTION_TYPES,
  createQmsActionSchema,
  executeQmsActionSchema,
  qmsActionListResponseSchema,
  qmsCodeResponseSchema,
  verifyQmsActionSchema,
  type QmsAction,
} from '@arza/contracts';
import { Badge, FactList, PageHeader, type Fact } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm, orNull } from '../hr/hr-dialog';
import { ReportExport } from '../reports/report-export';
import { usePermissions } from '../session/permissions';
import { QMS_REFRESH, bogotaToday, useQmsPeople, useQmsQuery } from './quality-queries';

// Bitácora de acciones correctivas y de mejora (RE-SGC-002, decisión 10): cada acción con su
// origen, hallazgo, causa raíz, responsable, fechas y verificación. La eficacia la verifica alguien
// distinto del responsable y de quien la ejecutó (decisión 8). Se descarga en CSV para Excel.

const STATUS_TONE = {
  open: 'warning',
  executed: 'info',
  effective: 'success',
  ineffective: 'destructive',
} as const;

export function ExecuteAction({ action }: { readonly action: QmsAction }): JSX.Element | null {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed={action.status === 'open'}
      label="Marcar ejecutada"
      title={`Ejecutar ${action.code}`}
      description={action.description}
      fields={[
        { key: 'evidence_note', label: 'Qué se hizo y dónde está la evidencia' },
        { key: 'executed_on', label: 'Fecha de ejecución', type: 'date', value: bogotaToday() },
      ]}
      schema={executeQmsActionSchema}
      prepare={(values) => ({ ...values, evidence_file_id: null })}
      run={(body, csrfToken) =>
        api.post(`/v1/qms/actions/${action.id}/actions/execute`, {
          body,
          csrfToken,
          version: action.version,
        })
      }
      submitLabel="Registrar ejecución"
      refresh={QMS_REFRESH}
    />
  );
}

function VerifyAction({ action }: { readonly action: QmsAction }): JSX.Element | null {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed={action.status === 'executed'}
      label="Verificar eficacia"
      title={`Verificar la eficacia de ${action.code}`}
      description="La verifica alguien distinto del responsable y de quien la ejecutó."
      fields={[
        {
          key: 'effective',
          label: 'Resultado',
          options: [
            { value: 'true', label: 'Eficaz: eliminó la causa' },
            { value: 'false', label: 'No eficaz: la no conformidad se reabre' },
          ],
        },
        { key: 'note', label: 'Cómo se verificó' },
        { key: 'verified_on', label: 'Fecha de verificación', type: 'date', value: bogotaToday() },
      ]}
      schema={verifyQmsActionSchema}
      prepare={(values) => ({ ...values, effective: values['effective'] === 'true' })}
      run={(body, csrfToken) =>
        api.post(`/v1/qms/actions/${action.id}/actions/verify`, {
          body,
          csrfToken,
          version: action.version,
        })
      }
      submitLabel="Registrar verificación"
      refresh={QMS_REFRESH}
    />
  );
}

function NewImprovement(): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const allowed = canAll('qms.action.manage');
  const people = useQmsPeople(allowed);
  return (
    <HrDialogForm
      allowed={allowed}
      label="Registrar acción de mejora"
      title="Registrar una acción de mejora"
      description="Una mejora no sale de una no conformidad ni de un riesgo."
      fields={[
        { key: 'description', label: 'Qué se hará' },
        { key: 'responsible_id', label: 'Responsable', options: people },
        { key: 'due_on', label: 'Fecha compromiso', type: 'date' },
        { key: 'notes', label: 'Observaciones (opcional)' },
      ]}
      schema={createQmsActionSchema}
      prepare={(values) => ({
        ...values,
        origin_type: 'improvement',
        origin_id: null,
        process_id: null,
        notes: orNull(values['notes']),
      })}
      run={(body, csrfToken) =>
        api.post('/v1/qms/actions', { body, csrfToken, schema: qmsCodeResponseSchema })
      }
      submitLabel="Registrar"
      refresh={QMS_REFRESH}
    />
  );
}

function actionFacts(action: QmsAction): Fact[] {
  const facts: Fact[] = [
    { label: 'Responsable', value: action.responsible.name },
    { label: 'Abierta el', value: formatDate(action.opened_on) },
    { label: 'Compromiso', value: formatDate(action.due_on) },
  ];
  if (action.executed_on !== null) {
    facts.push({ label: 'Ejecutada el', value: formatDate(action.executed_on) });
  }
  if (action.root_cause !== null) facts.push({ label: 'Causa raíz', value: action.root_cause });
  if (action.verified_by !== null) {
    facts.push({
      label: `Verificó ${action.verified_by.name} el ${formatDate(action.verified_on)}`,
      value: action.verification_note,
    });
  }
  return facts;
}

function ActionSteps({ action }: { readonly action: QmsAction }): JSX.Element {
  const { canAll } = usePermissions();
  return (
    <RowActions>
      {canAll('qms.action.manage') ? <ExecuteAction action={action} /> : null}
      {canAll('qms.action.verify') ? <VerifyAction action={action} /> : null}
    </RowActions>
  );
}

function actionRow(action: QmsAction): HrRow {
  const origin = action.origin === null ? '' : ` ${action.origin.code}`;
  const process = action.process === null ? '' : ` · ${action.process.name}`;
  return {
    code: action.code,
    title: action.description,
    detail: `${ACTION_TYPES[action.action_type]} · ${ACTION_ORIGINS[action.origin_type]}${origin}${process}`,
    status: (
      <Badge tone={action.overdue ? 'destructive' : STATUS_TONE[action.status]}>
        {action.overdue ? 'Vencida' : ACTION_STATUSES[action.status]}
      </Badge>
    ),
    mark: action.status,
    content: (
      <>
        <FactList facts={actionFacts(action)} />
        <ActionSteps action={action} />
      </>
    ),
  };
}

export function QualityActions(): JSX.Element {
  const query = useQmsQuery('/v1/qms/actions', qmsActionListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Bitácora de acciones"
        description="RE-SGC-002: acciones correctivas y de mejora con su verificación. Columnas por validar con el formato."
      />
      <div className="flex flex-wrap gap-3">
        <NewImprovement />
        <ReportExport report="quality_actions" />
      </div>
      <HrBlock id="acciones" title="Acciones">
        <QueryState query={query} loadingLabel="Cargando la bitácora">
          {({ data }) => (
            <HrRows
              label="Bitácora de acciones"
              items={data}
              empty="La bitácora aún no tiene acciones."
              keyOf={(item) => item.id}
              rowOf={actionRow}
            />
          )}
        </QueryState>
      </HrBlock>
    </div>
  );
}
