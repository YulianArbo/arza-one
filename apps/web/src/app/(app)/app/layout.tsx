import type { Metadata } from 'next';
import type { JSX, ReactNode } from 'react';

import { AppModule } from '../../../components/app-module';
import { AppShell } from '../../../components/app-shell/app-shell';
import { AssistantChat } from '../../../features/assistant/assistant-chat';
import { FormDraftRestore } from '../../../features/session/form-draft-restore';
import { RequireSession } from '../../../features/session/session-provider';

// Aplicación interna: nunca indexable (numeral 15.6).
export const metadata: Metadata = {
  title: { default: 'Inicio', template: '%s · ARZA ONE' },
  robots: { index: false, follow: false },
};

export default function InternalAppLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <RequireSession kind="internal">
      <FormDraftRestore />
      <AppShell>{children}</AppShell>
      <AppModule module="asistente" className="contents">
        <AssistantChat />
      </AppModule>
    </RequireSession>
  );
}
