import type { JSX } from 'react';

import { CompanySessionsCard } from './company-sessions';
import { UserList } from './user-list';

/** Usuarios y las sesiones de la empresa: la misma pantalla en su ruta y en la portada. */
export function UsersScreen(): JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <UserList />
      <CompanySessionsCard />
    </div>
  );
}
