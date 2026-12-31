import type { JSX } from 'react';

import { MobileMenu } from './mobile-menu';
import { NavigationList } from './navigation-list';

/** Los módulos de la plataforma en celular. */
export function MobileNavigation(props: {
  readonly permissions: readonly string[];
  readonly permissionsAll: readonly string[];
}): JSX.Element {
  return (
    <MobileMenu label="Menú principal" description="Módulos de la plataforma">
      {(close) => <NavigationList {...props} onNavigate={close} />}
    </MobileMenu>
  );
}
