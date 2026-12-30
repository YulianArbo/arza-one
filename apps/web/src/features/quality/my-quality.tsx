'use client';

import {
  ACTION_STATUSES,
  AUDIT_STATUSES,
  auditListResponseSchema,
  indicatorListResponseSchema,
  qmsActionListResponseSchema,
  type AuditSummary,
  type Indicator,
  type QmsAction,
} from '@arza/contracts';
import { Badge, Button } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { ExecuteAction } from './quality-actions';
import { AUDIT_TONE } from './quality-audits';
import { useQmsQuery } from './quality-queries';

// Mis acciones de calidad en Mi espacio (B38, decisión 3): las acciones a cargo de la persona, para
// marcarlas ejecutadas con su evidencia. Las vencidas escalan a la Dirección. Desde B39, también las
// auditorías que le asignaron y los indicadores a su cargo.

function actionRow(action: QmsAction): HrRow {
  const origin = action.origin === null ? '' : `${action.origin.code} · `;
  return {
    code: action.code,
    title: action.description,
    detail: `${origin}Compromiso ${formatDate(action.due_on)}`,
    status: (
      <Badge tone={action.overdue ? 'destructive' : 'info'}>
        {action.overdue ? 'Vencida' : ACTION_STATUSES[action.status]}
      </Badge>
    ),
    mark: action.status,
    content:
      action.status === 'open' ? (
        <RowActions>
          <ExecuteAction action={action} />
        </RowActions>
      ) : null,
  };
}

export function MyQualityActions(): JSX.Element | null {
  const { can } = usePermissions();
  const allowed = can('qms.action.manage');
  const query = useQmsQuery('/v1/qms/my/actions', qmsActionListResponseSchema, allowed);
  if (!allowed) return null;
  return (
    <HrBlock id="mis-acciones-calidad" title="Mis acciones de calidad">
      <QueryState query={query} loadingLabel="Cargando sus acciones">
        {({ data }) => (
          <HrRows
            label="Mis acciones de calidad"
            items={data}
            empty="No tiene acciones de calidad a su cargo."
            keyOf={(item) => item.id}
            rowOf={actionRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

/** Enlace a la ficha del registro, dentro de la fila abierta. */
function OpenLink(props: { readonly href: string; readonly label: string }): JSX.Element {
  return (
    <RowActions>
      <Button asChild size="sm">
        <Link href={props.href}>{props.label}</Link>
      </Button>
    </RowActions>
  );
}

function auditRow(audit: AuditSummary): HrRow {
  return {
    code: audit.code,
    title: audit.process.name,
    detail: `Auditor: ${audit.auditor.name} · programada el ${formatDate(audit.planned_on)} · ${String(audit.findings)} hallazgos`,
    status: <Badge tone={AUDIT_TONE[audit.status]}>{AUDIT_STATUSES[audit.status]}</Badge>,
    content: (
      <OpenLink href={`/app/calidad/auditorias/${audit.id}`} label={`Abrir ${audit.code}`} />
    ),
  };
}

/** Las auditorías asignadas a la persona (B39, decisión 1). */
export function MyAudits(): JSX.Element | null {
  const { can } = usePermissions();
  const allowed = can('qms.audit.execute');
  const query = useQmsQuery('/v1/qms/my/audits', auditListResponseSchema, allowed);
  if (!allowed) return null;
  return (
    <HrBlock id="mis-auditorias" title="Mis auditorías">
      <QueryState query={query} loadingLabel="Cargando sus auditorías">
        {({ data }) => (
          <HrRows
            label="Mis auditorías"
            items={data}
            empty="No tiene auditorías asignadas."
            keyOf={(item) => item.id}
            rowOf={auditRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function indicatorRow(item: Indicator): HrRow {
  const pending = item.pending_period;
  return {
    code: item.code,
    title: item.name,
    detail:
      pending === null
        ? null
        : `Falta la medición del periodo que empezó el ${formatDate(pending)}`,
    status:
      pending === null ? (
        <Badge tone="success">Al día</Badge>
      ) : (
        <Badge tone="warning">Pendiente</Badge>
      ),
    content: <OpenLink href={`/app/calidad/indicadores/${item.id}`} label={`Medir ${item.code}`} />,
  };
}

/** Los indicadores a cargo de la persona (B39, decisión 7). */
export function MyIndicators(): JSX.Element | null {
  const { can } = usePermissions();
  const allowed = can('qms.indicator.measure');
  const query = useQmsQuery('/v1/qms/my/indicators', indicatorListResponseSchema, allowed);
  if (!allowed) return null;
  return (
    <HrBlock id="mis-indicadores" title="Mis indicadores">
      <QueryState query={query} loadingLabel="Cargando sus indicadores">
        {({ data }) => (
          <HrRows
            label="Mis indicadores"
            items={data}
            empty="No tiene indicadores a su cargo."
            keyOf={(item) => item.id}
            rowOf={indicatorRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
