'use client';

import {
  AUDIT_STATUSES,
  CHECKLIST_RESULTS,
  FINDING_TYPES,
  auditDetailResponseSchema,
  type Audit,
  type AuditChecklistItem,
  type AuditFinding,
} from '@arza/contracts';
import { Badge, FactList, PageHeader, SectionTabs, type SectionTab } from '@arza/ui';
import type { JSX } from 'react';

import { BackToList, RecordPath, RecordState } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { FactsCard, type Fact } from '../crm/crm-facts';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import {
  AddFinding,
  CancelAudit,
  ChecklistItemForm,
  CloseAudit,
  FindingAction,
  ReportAudit,
  ReportPdf,
  StartAudit,
} from './audit-steps';
import { AUDIT_TONE } from './quality-audits';
import { useQmsQuery } from './quality-queries';

// Detalle de una auditoría (B39): sus datos, la lista de chequeo (RE-SGC-003), los hallazgos y el
// informe (RE-SGC-004). Quien lee Calidad la abre desde el programa; el auditor, desde Mi espacio.

function facts(audit: Audit): Fact[] {
  return [
    ['Proceso auditado', audit.process.name],
    ['Auditor', audit.auditor.name],
    ['Programada', formatDate(audit.planned_on)],
    ['Iniciada', audit.started_on === null ? '—' : formatDate(audit.started_on)],
    ['Informe', audit.reported_on === null ? '—' : formatDate(audit.reported_on)],
    ['Objetivo', audit.objective],
    ['Criterios', audit.criteria ?? '—'],
  ];
}

interface Question {
  readonly item: AuditChecklistItem;
  readonly index: number;
}

function questionRow(question: Question, edit: JSX.Element): HrRow {
  return {
    code: question.item.requirement,
    title: question.item.question,
    status: <Badge tone="neutral">{CHECKLIST_RESULTS[question.item.result]}</Badge>,
    content: (
      <>
        <FactList facts={[{ label: 'Evidencia', value: question.item.evidence ?? '—' }]} />
        <RowActions>{edit}</RowActions>
      </>
    ),
  };
}

function Checklist({ audit }: { readonly audit: Audit }): JSX.Element {
  const edit = (question: Question): JSX.Element => (
    <ChecklistItemForm audit={audit} index={question.index} />
  );
  return (
    <HrBlock
      id="lista-chequeo"
      title="Lista de chequeo"
      action={<ChecklistItemForm audit={audit} />}
    >
      {audit.checklist.length === 0 ? (
        <p className="text-muted-foreground">La lista de chequeo aún no tiene preguntas.</p>
      ) : (
        <RecordTable
          label="Lista de chequeo"
          headers={['Requisito', 'Pregunta', 'Resultado', 'Evidencia', '']}
          items={audit.checklist.map((item, index) => ({ item, index }))}
          keyOf={({ item, index }) => `${item.requirement}-${String(index)}`}
          cellsOf={(question) => [
            question.item.requirement,
            question.item.question,
            CHECKLIST_RESULTS[question.item.result],
            question.item.evidence ?? '—',
            edit(question),
          ]}
          rowOf={(question) => questionRow(question, edit(question))}
        />
      )}
    </HrBlock>
  );
}

function findingRow(audit: Audit, finding: AuditFinding): HrRow {
  const follow = finding.nonconformity ?? finding.action;
  return {
    code: finding.requirement,
    title: finding.description,
    detail: FINDING_TYPES[finding.type],
    status: follow === null ? null : <Badge tone="neutral">Seguimiento: {follow.code}</Badge>,
    mark: follow?.code ?? '',
    content: (
      <>
        <FactList facts={[{ label: 'Evidencia', value: finding.evidence }]} />
        <RowActions>
          <FindingAction audit={audit} finding={finding} />
        </RowActions>
      </>
    ),
  };
}

interface DetailProps {
  readonly audit: Audit;
  readonly findings: readonly AuditFinding[];
  readonly mine: boolean;
}

function tabsOf({ audit, findings }: DetailProps): SectionTab[] {
  const tabs: SectionTab[] = [
    {
      id: 'chequeo',
      label: 'Lista de chequeo',
      content: () => <Checklist audit={audit} />,
    },
    {
      id: 'hallazgos',
      label: 'Hallazgos',
      content: () => (
        <HrBlock id="hallazgos" title="Hallazgos" action={<AddFinding audit={audit} />}>
          <HrRows
            label="Hallazgos"
            items={findings}
            empty="La auditoría aún no tiene hallazgos."
            keyOf={(item) => item.id}
            rowOf={(item) => findingRow(audit, item)}
          />
        </HrBlock>
      ),
    },
  ];
  if (audit.conclusions === null) return tabs;
  const conclusions = (
    <HrBlock id="conclusiones" title="Conclusiones" card>
      <p>{audit.conclusions}</p>
    </HrBlock>
  );
  return [...tabs, { id: 'conclusiones', label: 'Conclusiones', content: () => conclusions }];
}

/** Lo que recorre una auditoría; cancelada se sale del camino. */
const PATH = ['planned', 'in_progress', 'reported', 'closed'] as const;

function AuditState({ audit, mine }: Omit<DetailProps, 'findings'>): JSX.Element {
  return (
    <RecordState>
      <RecordPath path={PATH} labels={AUDIT_STATUSES} status={audit.status} />
      {audit.cancel_reason === null ? null : (
        <p className="text-muted-foreground">Cancelada: {audit.cancel_reason}</p>
      )}
      <RowActions>
        <StartAudit audit={audit} />
        <ReportAudit audit={audit} />
        <CloseAudit audit={audit} />
        <CancelAudit audit={audit} />
        <ReportPdf audit={audit} mine={mine} />
      </RowActions>
    </RecordState>
  );
}

function Detail(props: DetailProps): JSX.Element {
  const { audit, mine } = props;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={`Auditoría ${audit.code}`}
        description={audit.objective}
        status={<Badge tone={AUDIT_TONE[audit.status]}>{AUDIT_STATUSES[audit.status]}</Badge>}
        eyebrow={
          mine ? null : <BackToList href="/app/calidad/auditorias" label="Volver al programa" />
        }
      />
      <AuditState audit={audit} mine={mine} />
      <FactsCard title="Datos de la auditoría" facts={facts(audit)} />
      <SectionTabs label="Secciones de la auditoría" tabs={tabsOf(props)} />
    </div>
  );
}

export function QualityAuditDetail({ id }: { readonly id: string }): JSX.Element {
  const { canAll } = usePermissions();
  const mine = !canAll('qms.read');
  const path = mine ? `/v1/qms/my/audits/${id}` : `/v1/qms/audits/${id}`;
  const query = useQmsQuery(path, auditDetailResponseSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando la auditoría">
      {(data) => <Detail audit={data.audit} findings={data.findings} mine={mine} />}
    </QueryState>
  );
}
