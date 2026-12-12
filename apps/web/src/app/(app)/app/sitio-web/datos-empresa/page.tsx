import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../../components/app-shell/page-header';
import { RequirePermission } from '../../../../../features/session/permissions';
import { ProfilePanel } from '../../../../../features/website/profile-panel';

export const metadata: Metadata = { title: 'Datos de la empresa en el sitio' };

export default function Page(): JSX.Element {
  return (
    <RequirePermission anyOf={['web.page.manage']}>
      <PageHeader
        title="Datos de la empresa en el sitio"
        description="Teléfono, WhatsApp, correo, horario y redes sociales que ven los visitantes. Lo que deje vacío no se muestra."
      />
      <ProfilePanel />
    </RequirePermission>
  );
}
