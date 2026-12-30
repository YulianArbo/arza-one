'use client';

import {
  AUDIT_PROGRAM_STATUSES,
  AUDIT_STATUSES,
  FINDING_TYPES,
  auditFindingListResponseSchema,
  auditProgramListResponseSchema,
  planAuditSchema,
  qmsCodeResponseSchema,
  qmsCreatedResponseSchema,
  saveAuditProgramSchema,
  type AuditFinding,
  type AuditProgram,
  type AuditSummary,
} from '@arza/contracts';
import { Badge, FactList, PageHeader } from '@arza/ui';
import type { JSX } from 'react';

import { OpenRecord } from '../../components/record-parts';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton, HrDialogForm, orNull } from '../hr/hr-dialog';
import type { HrField } from '../hr/hr-form';
import { usePermissions } from '../session/permissions';
import {
  QMS_REFRESH,
  bogotaToday,
  useQmsPeople,
  useQmsProcesses,
  useQmsQuery,
} from './quality-queries';

// Programa anual y auditorías internas (B39; PL-SGC-001 y PL-SGC-002). Calidad arma y publica el
// programa y asigna cada auditoría a un colaborador que no sea del proceso auditado (decisiones 1,
// 2 y 4); el auditor la ejecuta desde su detalle o desde Mi espacio.

export const AUDIT_TONE = {
  planned: 'info',
  in_progress: 'warning',
  reported: 'success',
  closed: 'neutral',
  cancelled: 'neutral',
} as const;

function programFields(program?: AuditProgram): HrField[] {
  const year = Number(bogotaToday().slice(0, 4)) + 1;
  return [
    { key: 'year', label: 'Año', type: 'number', value: String(program?.year ?? year) },
    { key: 'objectives', label: 'Objetivos', value: program?.objectives ?? '' },
    { key: 'scope', label: 'Alcance', value: program?.scope ?? '' },
    { key: 'criteria', label: 'Criterios', value: program?.criteria ?? '' },
  ];
}

function ProgramForm({ program }: { readonly program?: AuditProgram }): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const editing = program !== undefined;
  return (
    <HrDialogForm
      allowed={canAll('qms.audit.plan')}
      variant={editing ? 'outline' : 'primary'}
      label={editing ? 'Editar programa' : 'Crear programa anual'}
      title={editing ? `Editar el programa ${String(program.year)}` : 'Crear el programa anual'}
      description="Un programa por año: objetivos, alcance y criterios de las auditorías."
      fields={programFields(program)}
      schema={saveAuditProgramSchema}
      prepare={(values) => ({ ...values, year: Number(values['year']) })}
      run={(body, csrfToken) =>
        editing
          ? api.patch(`/v1/qms/audit-programs/${program.id}`, {
              body,
              csrfToken,
              version: program.version,
            })
          : api.post('/v1/qms/audit-programs', {
              body,
              csrfToken,
              schema: qmsCreatedResponseSchema,
            })
      }
      submitLabel="Guardar"
      refresh={QMS_REFRESH}
    />
  );
}

function PlanAudit({ program }: { readonly program: AuditProgram }): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const allowed = canAll('qms.audit.plan');
  const processes = useQmsProcesses(allowed);
  const people = useQmsPeople(allowed);
  return (
    <HrDialogForm
      allowed={allowed}
      variant="outline"
      label="Programar auditoría"
      title={`Programar una auditoría del ${String(program.year)}`}
      description="El auditor no puede ser del proceso auditado ni dirigirlo."
      fields={[
        { key: 'process_id', label: 'Proceso auditado', options: processes },
        { key: 'auditor_id', label: 'Auditor', options: people },
        { key: 'planned_on', label: 'Fecha programada', type: 'date' },
        { key: 'objective', label: 'Objetivo' },
        { key: 'criteria', label: 'Criterios (opcional)' },
      ]}
      schema={planAuditSchema}
      prepare={(values) => ({
        ...values,
        program_id: program.id,
        criteria: orNull(values['criteria']),
      })}
      run={(body, csrfToken) =>
        api.post('/v1/qms/audits', { body, csrfToken, schema: qmsCodeResponseSchema })
      }
      submitLabel="Programar"
      refresh={QMS_REFRESH}
    />
  );
}

function PublishProgram({ program }: { readonly program: AuditProgram }): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  if (!canAll('qms.audit.plan') || program.status !== 'draft') return null;
  return (
    <HrActionButton
      label="Publicar"
      pendingLabel="Publicando…"
      ariaLabel={`Publicar el programa ${String(program.year)}`}
      run={(csrfToken) =>
        api.post(`/v1/qms/audit-programs/${program.id}/actions/publish`, {
          body: {},
          csrfToken,
          version: program.version,
        })
      }
      refresh={QMS_REFRESH}
    />
  );
}

function auditRow(audit: AuditSummary): HrRow {
  return {
    code: audit.code,
    title: audit.process.name,
    detail: `Auditor: ${audit.auditor.name} · programada el ${formatDate(audit.planned_on)} · ${String(audit.findings)} hallazgos`,
    status: <Badge tone={AUDIT_TONE[audit.status]}>{AUDIT_STATUSES[audit.status]}</Badge>,
    mark: audit.status,
    content: (
      <RowActions>
        <OpenRecord href={`/app/calidad/auditorias/${audit.id}`} label={`Abrir ${audit.code}`} />
      </RowActions>
    ),
  };
}

function ProgramCard({ program }: { readonly program: AuditProgram }): JSX.Element {
  const title = `Programa ${String(program.year)}`;
  return (
    <HrBlock
      id={`programa-${String(program.year)}`}
      title={title}
      status={
        <Badge tone={program.status === 'draft' ? 'info' : 'success'}>
          {AUDIT_PROGRAM_STATUSES[program.status]}
        </Badge>
      }
    >
      <FactList
        facts={[
          { label: 'Objetivos', value: program.objectives },
          { label: 'Alcance', value: program.scope },
          { label: 'Criterios', value: program.criteria },
        ]}
      />
      <RowActions>
        <PlanAudit program={program} />
        <PublishProgram program={program} />
        <ProgramForm program={program} />
      </RowActions>
      <HrRows
        label={`Auditorías del programa ${String(program.year)}`}
        items={program.audits}
        empty="El programa aún no tiene auditorías."
        keyOf={(item) => item.id}
        rowOf={auditRow}
      />
    </HrBlock>
  );
}

function findingRow(finding: AuditFinding): HrRow {
  const follow = finding.nonconformity ?? finding.action;
  return {
    code: finding.audit.code,
    title: `${finding.requirement}: ${finding.description}`,
    detail: `${FINDING_TYPES[finding.type]} · ${finding.process.name}`,
    status: (
      <Badge tone="neutral">
        {follow === null ? 'Sin seguimiento aún' : `Seguimiento: ${follow.code}`}
      </Badge>
    ),
  };
}

function Findings(): JSX.Element {
  const query = useQmsQuery('/v1/qms/findings', auditFindingListResponseSchema);
  return (
    <HrBlock id="hallazgos" title="Hallazgos de las auditorías">
      <QueryState query={query} loadingLabel="Cargando los hallazgos">
        {({ data }) => (
          <HrRows
            label="Hallazgos de las auditorías"
            items={data}
            empty="Aún no hay hallazgos."
            keyOf={(item) => item.id}
            rowOf={findingRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

export function QualityAudits(): JSX.Element {
  const query = useQmsQuery('/v1/qms/audit-programs', auditProgramListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Programa y auditorías"
        description="PL-SGC-001 y PL-SGC-002. Un auditor no audita su propio proceso."
      />
      <div>
        <ProgramForm />
      </div>
      <QueryState query={query} loadingLabel="Cargando los programas">
        {({ data }) =>
          data.length === 0 ? (
            <p className="text-muted-foreground">Aún no hay programas de auditoría.</p>
          ) : (
            <div className="flex flex-col gap-8">
              {data.map((program) => (
                <ProgramCard key={program.id} program={program} />
              ))}
            </div>
          )
        }
      </QueryState>
      <Findings />
    </div>
  );
}
