import Link from 'next/link';
import type { JSX } from 'react';

import { BrandLogo } from '../../components/brand-logo';
import { ThemeMenu } from '../../components/theme-menu';
import { ABOUT_PATH } from './about-content';
import { BogotaClock } from './bogota-clock';
import { CookiePreferencesLink } from './cookie-consent';
import { LOGIN_PATH } from './poster-content';
import { SitePageLinks } from './public-content';
import {
  COMPANY,
  CONTACT_PATH,
  LEGAL_TEXTS,
  SITE_ENTRY_PATHS,
  legalPath,
  sectionHref,
} from './site-content';
import { SiteIcon } from './site-icons';
import { SiteHeaderBar } from './site-nav';
import { CompanyLine, SocialLinks } from './site-profile';

// Encabezado y pie de la vitrina (B22A; «Retícula viva», 12/2026): barra de cristal y pie de cinco
// grupos que identifica a la empresa (17.18).

export function SiteHeader(): JSX.Element {
  return (
    <header data-top="true" className="site-header">
      <SiteHeaderBar
        logo={
          <Link href="/" aria-label="ARZA ONE, inicio" className="shrink-0 text-foreground">
            <BrandLogo className="h-6 w-auto" />
          </Link>
        }
      />
    </header>
  );
}

interface FooterLink {
  readonly href: string;
  readonly label: string;
}

const FOOTER_COLUMNS: readonly { readonly title: string; readonly links: readonly FooterLink[] }[] =
  [
    {
      title: 'Empresa',
      links: [
        { href: ABOUT_PATH, label: 'Nosotros' },
        { href: sectionHref('servicios'), label: 'Servicios' },
        { href: SITE_ENTRY_PATHS.project, label: 'Proyectos' },
        { href: SITE_ENTRY_PATHS.news, label: 'Noticias' },
        { href: CONTACT_PATH, label: 'Contacto' },
      ],
    },
    {
      title: 'Producto',
      links: [
        { href: sectionHref('plataforma'), label: 'Explorar ARZA ONE' },
        { href: LOGIN_PATH, label: 'Iniciar sesión' },
        { href: LOGIN_PATH, label: 'Portal de clientes' },
        { href: '/verificar', label: 'Verificar documento' },
      ],
    },
    {
      title: 'Atención',
      links: [
        { href: sectionHref('cotizar'), label: 'Solicitar cotización' },
        { href: '/pqrsf', label: 'Radicar una PQRSF' },
        { href: '/pqrsf/consulta', label: 'Consultar una PQRSF' },
        { href: SITE_ENTRY_PATHS.faq, label: 'Preguntas frecuentes' },
        { href: '/derechos-del-titular', label: 'Mis datos personales' },
      ],
    },
    {
      title: 'Legal y privacidad',
      links: LEGAL_TEXTS.map((text) => ({ href: legalPath(text), label: text.title })),
    },
  ];

function FooterColumns(): JSX.Element {
  return (
    <>
      {FOOTER_COLUMNS.map((column) => (
        <nav key={column.title} aria-label={column.title} className="flex flex-col gap-1 text-sm">
          <span className="mb-1 font-semibold text-white">{column.title}</span>
          {column.links.map((link) => (
            <Link key={link.label} href={link.href} className="py-1">
              {link.label}
            </Link>
          ))}
          {column.title === 'Empresa' ? <SitePageLinks /> : null}
          {column.title === 'Legal y privacidad' ? <CookiePreferencesLink /> : null}
        </nav>
      ))}
    </>
  );
}

function FooterIdentity(): JSX.Element {
  return (
    <div className="site-frame flex flex-wrap items-center justify-between gap-x-6 gap-y-4 pt-5 pb-28 text-[0.8125rem]">
      <div className="flex max-w-2xl flex-col gap-1">
        <CompanyLine />
        <p>
          <BogotaClock /> · Fotos de Unsplash, licencia libre
        </p>
      </div>
      <div className="flex items-center gap-4">
        <ThemeMenu />
        <a
          href="#inicio"
          className="site-foot-link inline-flex min-h-11 items-center gap-2 font-medium"
        >
          Volver arriba
          <SiteIcon name="up" />
        </a>
      </div>
    </div>
  );
}

export function SiteFooter(): JSX.Element {
  return (
    <footer className="site-footer">
      <div className="site-frame grid gap-8 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="flex flex-col gap-4 sm:max-lg:col-span-2">
          <BrandLogo onDark className="h-6 w-auto self-start text-white" />
          <p className="max-w-[20em] text-sm">
            {COMPANY.legalName} · Innovando el presente, construyendo el futuro.
          </p>
          <SocialLinks />
        </div>
        <FooterColumns />
      </div>
      <div className="border-t">
        <FooterIdentity />
      </div>
    </footer>
  );
}
