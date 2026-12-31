import type { Metadata } from 'next';
import type { JSX, ReactNode } from 'react';

import { PortalGate } from '../../../features/portal/portal-gate';
import { PortalShell } from '../../../features/portal/portal-shell';
import { FormDraftRestore } from '../../../features/session/form-draft-restore';
import { RequireSession } from '../../../features/session/session-provider';

// Portal del cliente: nunca indexable (numeral 15.6). Se diseña primero para celular (16.6).
export const metadata: Metadata = {
  title: { default: 'Portal del cliente', template: '%s · Portal ARZA ONE' },
  robots: { index: false, follow: false },
};

export default function PortalLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <RequireSession kind="portal">
      <FormDraftRestore />
      <PortalShell>
        <PortalGate>{children}</PortalGate>
      </PortalShell>
    </RequireSession>
  );
}
