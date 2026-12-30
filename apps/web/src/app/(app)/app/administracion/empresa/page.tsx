import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../../components/app-shell/page-header';
import { CompanyScreen } from '../../../../../features/administration/company-screen';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Empresa y sedes' };

export default function CompanyPage(): JSX.Element {
  return (
    <RequirePermission anyOf={['core.tenant.read']}>
      <PageHeader
        title="Empresa y sedes"
        description="Datos legales, marca y sedes de la empresa. Salen en los documentos y en las pantallas de la plataforma."
      />
      <CompanyScreen />
    </RequirePermission>
  );
}
