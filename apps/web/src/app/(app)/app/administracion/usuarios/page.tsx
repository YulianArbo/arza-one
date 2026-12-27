import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../../components/app-shell/page-header';
import { CompanySessionsCard } from '../../../../../features/administration/company-sessions';
import { UserList } from '../../../../../features/administration/user-list';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Usuarios' };

export default function UsersPage(): JSX.Element {
  return (
    <RequirePermission anyOf={['iam.user.read']}>
      <PageHeader
        title="Usuarios"
        description="Personas con cuenta en ARZA ONE y sus roles vigentes."
      />
      <div className="flex flex-col gap-6">
        <UserList />
        <CompanySessionsCard />
      </div>
    </RequirePermission>
  );
}
