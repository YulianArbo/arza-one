'use client';

import { EmptyState, LoadingState } from '@arza/ui';
import { Bell, LayoutDashboard } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { useNotifications } from '../notifications/queries';
import { HrBlock, HrRows } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { CrmOverview } from './crm-overview';
import { AttentionPanel, ContinuePanel } from './journey-panels';
import { TaskOverview } from './task-overview';

// Tablero de Inicio según el rol (16.3, B22A y B22B): cada bloque aparece si la persona puede
// verlo. Arriba, lo que requiere atención y los módulos recientes; debajo, cifras y avisos.

function RecentNotices(): JSX.Element {
  return (
    <HrBlock id="avisos-recientes" title="Avisos recientes">
      <QueryState query={useNotifications(false, 5)} loadingLabel="Cargando sus avisos">
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState
              title="Sin avisos"
              description="Aquí verá los avisos de sus procesos."
              icon={<Bell />}
            />
          ) : (
            <HrRows
              label="Avisos recientes"
              items={items}
              empty=""
              keyOf={(notice) => notice.id}
              rowOf={(notice) => ({
                title:
                  notice.link === null ? (
                    notice.title
                  ) : (
                    <Link className="underline" href={notice.link}>
                      {notice.title}
                    </Link>
                  ),
                detail: formatDateTime(notice.delivered_at),
              })}
            />
          )
        }
      </QueryState>
    </HrBlock>
  );
}

export function HomeDashboard(): JSX.Element {
  const permissions = usePermissions();
  if (!permissions.ready) return <LoadingState label="Preparando su tablero" />;
  const tasks = permissions.can('wf.task.work');
  const crm = permissions.can('crm.report.read');
  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        {tasks ? <AttentionPanel /> : null}
        <ContinuePanel />
      </div>
      {tasks ? <TaskOverview /> : null}
      {crm ? <CrmOverview /> : null}
      {tasks || crm ? null : (
        <EmptyState
          title="Su tablero"
          description="Su rol todavía no tiene indicadores. Use el menú para ir a sus módulos."
          icon={<LayoutDashboard />}
        />
      )}
      <RecentNotices />
    </div>
  );
}
