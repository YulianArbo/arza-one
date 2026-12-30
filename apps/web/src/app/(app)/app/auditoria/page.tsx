import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../components/app-shell/page-header';
import { AuditEvents } from '../../../../features/audit/audit-events';
import { HrBlock } from '../../../../features/hr/hr-block';
import { RequirePermission } from '../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Auditoría' };

export default function AuditPage(): JSX.Element {
  return (
    <RequirePermission anyOf={['audit.event.read']}>
      <PageHeader
        title="Auditoría"
        description="Quién hizo qué y cuándo en ARZA ONE. Consultar la auditoría también queda registrado."
      />
      <HrBlock id="consulta-eventos" title="Consulta de eventos">
        <AuditEvents />
      </HrBlock>
    </RequirePermission>
  );
}
