'use client';

import { Button, cn } from '@arza/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { JSX } from 'react';

import { CrumbTrail } from '../../components/app-shell/crumb-trail';
import type { Crumb } from '../../components/app-shell/navigation';
import { UserMenu } from '../../components/app-shell/top-bar-menus';
import { BrandLogo } from '../../components/brand-logo';
import { ThemeMenu } from '../../components/theme-menu';
import { CompanyBrand } from '../tenancy/company-brand';
import { PortalCompany } from './portal-company';
import { PortalMobileMenu } from './portal-menu';
import { portalRecordAt, usePortalRecordName } from './portal-queries';
import { PORTAL_PATHS, portalBack, portalPath, portalSectionAt } from './portal-sections';

/** La ruta de una ficha termina en su nombre. */
function RecordTrail(props: {
  readonly parents: readonly Crumb[];
  readonly record: NonNullable<ReturnType<typeof portalRecordAt>>;
}): JSX.Element {
  const label = usePortalRecordName(props.record);
  return <CrumbTrail items={[...props.parents, { href: props.record.path, label }]} />;
}

/** «Portal de clientes / Proyectos / nombre»; las partes anteriores son enlaces. */
function PortalTrail({ pathname }: { readonly pathname: string }): JSX.Element {
  const section = portalSectionAt(pathname);
  const parents: Crumb[] = [{ href: PORTAL_PATHS.home, label: 'Portal de clientes' }];
  if (section !== undefined && section.slug !== '') {
    parents.push({ href: portalPath(section), label: section.label });
  }
  const record = portalRecordAt(pathname);
  if (record === null) return <CrumbTrail items={parents} />;
  return <RecordTrail parents={parents} record={record} />;
}

/** «Volver», a la vista en todas las secciones y fichas, también en celular. */
function PortalBack({ pathname }: { readonly pathname: string }): JSX.Element | null {
  const back = portalBack(pathname);
  if (back === null) return null;
  return (
    <Button asChild variant="outline" size="sm" className="shrink-0">
      <Link href={back.href}>{back.label}</Link>
    </Button>
  );
}

/**
 * Barra superior del portal (31/12/2026): «Volver» y la ruta a la izquierda; a la derecha, la
 * apariencia, la marca de la empresa, la empresa cliente y la persona. En celular ocupa una fila: el
 * menú, el logo o «Volver», y la persona.
 */
export function PortalTopBar(): JSX.Element {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 flex min-h-16 items-center gap-x-2 border-b bg-card px-3 sm:px-4 lg:px-6">
      <PortalMobileMenu />
      <Link
        href={PORTAL_PATHS.home}
        aria-label="ARZA ONE, inicio del portal"
        className={cn(
          'flex shrink-0 items-center text-foreground md:hidden',
          portalBack(pathname) !== null && 'hidden',
        )}
      >
        <BrandLogo className="h-6 w-auto" />
      </Link>
      <PortalBack pathname={pathname} />
      <div className="hidden min-w-0 flex-1 items-center md:flex">
        <PortalTrail pathname={pathname} />
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        <ThemeMenu className="mx-1 hidden sm:inline-flex" />
        <div className="hidden lg:block">
          <CompanyBrand nameClassName="max-2xl:hidden" />
        </div>
        <div className="hidden sm:block">
          <PortalCompany />
        </div>
        <UserMenu compact />
      </div>
    </header>
  );
}
