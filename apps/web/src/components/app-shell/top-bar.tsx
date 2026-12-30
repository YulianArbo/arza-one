import Link from 'next/link';
import type { JSX } from 'react';

import { NotificationsMenu } from '../../features/notifications/notifications-menu';
import { CompanyBrand } from '../../features/tenancy/company-brand';
import { BrandLogo } from '../brand-logo';
import { ThemeMenu } from '../theme-menu';
import { AppBreadcrumb } from './app-breadcrumb';
import { BackToModule } from './back-to-module';
import { GlobalSearch } from './global-search';
import { MobileNavigation } from './mobile-navigation';
import { APP_HOME } from './navigation';
import { HelpMenu, UserMenu } from './top-bar-menus';

/**
 * Zona 2 de la figura 16.3 (B22B): «Volver a» y la ruta a la izquierda; a la derecha búsqueda,
 * ayuda, avisos, apariencia y la persona; la marca de la empresa (B48) en pantallas anchas. El logo
 * va en el menú; en celular, aquí, y «Volver a» ocupa una segunda fila.
 */
export function TopBar({
  permissions,
  permissionsAll,
}: {
  permissions: readonly string[];
  permissionsAll: readonly string[];
}): JSX.Element {
  return (
    <header className="sticky top-0 z-40 flex min-h-16 flex-wrap items-center gap-x-2 border-b bg-card px-3 py-2.5 sm:px-4 md:flex-nowrap md:py-0 lg:px-6">
      <MobileNavigation permissions={permissions} permissionsAll={permissionsAll} />
      <Link href={APP_HOME} className="flex shrink-0 items-center text-foreground md:hidden">
        <BrandLogo markOnly className="h-6 w-auto" />
      </Link>
      <BackToModule />
      <div className="hidden min-w-0 flex-1 items-center md:flex">
        <AppBreadcrumb />
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        <div className="hidden lg:block">
          <CompanyBrand nameClassName="max-2xl:hidden" />
        </div>
        <GlobalSearch />
        <HelpMenu />
        <NotificationsMenu />
        <ThemeMenu className="mx-1 hidden sm:inline-flex" />
        <UserMenu />
      </div>
    </header>
  );
}
