'use client';

import {
  SST_INCIDENT_KINDS,
  SST_INCIDENT_STATUS,
  closeIncidentSchema,
  investigationPlanSchema,
  reportToArlSchema,
  sstIncidentDetailSchema,
  sstIncidentListResponseSchema,
  startInvestigationSchema,
  type SstIncidentDetail,
  type SstIncidentSummary,
} from '@arza/contracts';
import { Badge, PageHeader } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton, HrDialogForm } from '../hr/hr-dialog';
import { usePermissions } from '../session/permissions';
import { actionsOf, planFields } from './sst-incident-plan';
import { useSstPeople } from './sst-options';
import { useSstQuery } from './sst-queries';
import { UnsafeReports } from './sst-unsafe-reports';

// Incidentes, accidentes e investigación; actos y condiciones inseguras (B37, decisiones 5 y 6).
// El accidente muestra su plazo para la ARL y se marca en rojo si ya venció sin reporte.

type Post = (action: string, body: object, csrfToken: string) => Promise<unknown>;
interface StepProps {
  readonly summary: SstIncidentSummary;
  readonly post: Post;
}
function PlanStep(props: StepProps): JSX.Element | null {
  const people = useSstPeople(props.summary.status === 'investigating');
  return (
    <HrDialogForm
      allowed={props.summary.status === 'investigating'}
      variant={owesArl(props.summary) ? 'outline' : 'primary'}
      label="Registrar plan"
      title={`Causas y plan de acción · ${props.summary.code}`}
      description="Registre hasta tres acciones; cada responsable recibirá el aviso."
      fields={planFields(people)}
      schema={investigationPlanSchema}
      prepare={(values) => ({
        immediate_causes: values['immediate_causes'],
        root_causes: values['root_causes'],
        actions: actionsOf(values),
      })}
      run={(body, csrfToken) => props.post('plan', body, csrfToken)}
      submitLabel="Registrar plan"
    />
  );
}

/** El reporte a la ARL tiene plazo legal: mientras falte, es la acción que sigue (D4). */
function owesArl(summary: SstIncidentSummary): boolean {
  return summary.kind === 'accident' && summary.arl_reported_on === null;
}

function ArlStep(props: StepProps): JSX.Element | null {
  const { summary } = props;
  return (
    <HrDialogForm
      allowed={owesArl(summary)}
      label="Registrar reporte a la ARL"
      title={`Reporte a la ARL · ${summary.code}`}
      description={`Fecha límite: ${formatDate(summary.arl_due_on)}.`}
      fields={[
        { key: 'reported_on', label: 'Fecha del reporte', type: 'date' },
        {
          key: 'filing_number',
          label: 'Número de radicado del FURAT',
          help: 'El número que entrega la ARL al recibir el reporte del accidente.',
        },
      ]}
      schema={reportToArlSchema}
      run={(body, csrfToken) => props.post('report-arl', body, csrfToken)}
      submitLabel="Registrar"
    />
  );
}

function InvestigateStep(props: StepProps): JSX.Element | null {
  return (
    <HrDialogForm
      allowed={props.summary.status === 'reported'}
      variant={owesArl(props.summary) ? 'outline' : 'primary'}
      label="Investigar"
      title={`Abrir la investigación · ${props.summary.code}`}
      description="Indique quiénes investigan: jefe inmediato, COPASST y SST."
      fields={[{ key: 'team', label: 'Equipo investigador' }]}
      schema={startInvestigationSchema}
      prepare={(values) => ({ ...values, affected_employee_id: null })}
      run={(body, csrfToken) => props.post('investigate', body, csrfToken)}
      submitLabel="Abrir investigación"
    />
  );
}

function CloseStep(props: StepProps): JSX.Element | null {
  return (
    <HrDialogForm
      allowed={props.summary.status === 'action_plan'}
      variant={owesArl(props.summary) ? 'outline' : 'primary'}
      label="Cerrar"
      title={`Cerrar el incidente · ${props.summary.code}`}
      description="Se cierra con todas las acciones hechas y, si es accidente, reportado a la ARL."
      fields={[{ key: 'conclusion', label: 'Conclusión y lecciones aprendidas' }]}
      schema={closeIncidentSchema}
      run={(body, csrfToken) => props.post('close', body, csrfToken)}
      submitLabel="Cerrar incidente"
    />
  );
}

function Steps({ summary }: { readonly summary: SstIncidentSummary }): JSX.Element {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const post: Post = (action, body, csrfToken) =>
    api.post(`/v1/sst/incidents/${summary.id}/actions/${action}`, {
      body,
      csrfToken,
      version: summary.version,
    });
  const investigates = canAll('sst.incident.investigate');
  return (
    <>
      {investigates ? <ArlStep summary={summary} post={post} /> : null}
      {investigates ? <InvestigateStep summary={summary} post={post} /> : null}
      {investigates ? <PlanStep summary={summary} post={post} /> : null}
      {canAll('sst.incident.close') ? <CloseStep summary={summary} post={post} /> : null}
    </>
  );
}

/** La foto puede mostrar lesiones: la abre solo quien investiga. */
function IncidentPhoto({ detail }: { readonly detail: SstIncidentDetail }): JSX.Element | null {
  const { canAll } = usePermissions();
  if (detail.photo_file_id === null || !canAll('sst.incident.investigate')) return null;
  return (
    <SupportButton
      path={`/v1/sst/incidents/${detail.id}/photo`}
      label="Abrir foto"
      context={detail.code}
    />
  );
}

function Detail({ detail }: { readonly detail: SstIncidentDetail }): JSX.Element {
  return (
    <div className="flex w-full flex-col gap-1 rounded-lg bg-muted p-4">
      <span>Qué pasó: {detail.description}</span>
      {detail.arl_filing_number === null ? null : (
        <span>Radicado ARL: {detail.arl_filing_number}</span>
      )}
      {detail.team === null ? null : <span>Equipo: {detail.team}</span>}
      {detail.root_causes === null ? null : <span>Causas raíz: {detail.root_causes}</span>}
      {detail.actions.map((action) => (
        <span key={action.id}>
          Acción: {action.description} · {action.responsible.name} · vence{' '}
          {formatDate(action.due_on)} ·{' '}
          {action.done_on === null ? 'pendiente' : `hecha el ${formatDate(action.done_on)}`}
        </span>
      ))}
      {detail.conclusion === null ? null : <span>Conclusión: {detail.conclusion}</span>}
      <IncidentPhoto detail={detail} />
    </div>
  );
}

function ArlBadge({ summary }: { readonly summary: SstIncidentSummary }): JSX.Element | null {
  if (summary.kind !== 'accident') return null;
  if (summary.arl_reported_on !== null) {
    return <Badge tone="success">ARL: reportado el {formatDate(summary.arl_reported_on)}</Badge>;
  }
  return (
    <Badge tone={summary.arl_overdue ? 'destructive' : 'warning'}>
      ARL: reportar a más tardar el {formatDate(summary.arl_due_on)}
    </Badge>
  );
}

function IncidentContent({ summary }: { readonly summary: SstIncidentSummary }): JSX.Element {
  const api = useApiClient();
  const [detail, setDetail] = useState<SstIncidentDetail | null>(null);
  return (
    <>
      <RowActions>
        <HrActionButton
          label="Ver detalle"
          pendingLabel="Abriendo…"
          ariaLabel={`Ver detalle de ${summary.code}`}
          run={async () => {
            const path = `/v1/sst/incidents/${summary.id}`;
            setDetail(await api.get(path, { schema: sstIncidentDetailSchema }));
          }}
        />
        <Steps summary={summary} />
      </RowActions>
      {detail === null ? null : <Detail detail={detail} />}
    </>
  );
}

const INCIDENT_TONE = {
  reported: 'warning',
  investigating: 'info',
  action_plan: 'info',
  closed: 'success',
} as const;

function incidentRow(summary: SstIncidentSummary): HrRow {
  return {
    code: summary.code,
    title: SST_INCIDENT_KINDS[summary.kind],
    detail: `${formatDateTime(summary.occurred_at)} · ${summary.location}`,
    status: (
      <span className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
        <Badge tone={INCIDENT_TONE[summary.status]}>{SST_INCIDENT_STATUS[summary.status]}</Badge>
        <ArlBadge summary={summary} />
      </span>
    ),
    mark: String(summary.version),
    content: <IncidentContent summary={summary} />,
  };
}

export function SstIncidents(): JSX.Element {
  const query = useSstQuery('/v1/sst/incidents', sstIncidentListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Incidentes y reportes"
        description="Los accidentes se reportan a la ARL dentro de los dos días hábiles siguientes."
      />
      <HrBlock id="incidentes" title="Incidentes y accidentes">
        <QueryState query={query} loadingLabel="Cargando incidentes">
          {({ data }) => (
            <HrRows
              label="Incidentes y accidentes"
              items={data}
              empty="No hay incidentes reportados."
              keyOf={(item) => item.id}
              rowOf={incidentRow}
            />
          )}
        </QueryState>
      </HrBlock>
      <UnsafeReports />
    </div>
  );
}
