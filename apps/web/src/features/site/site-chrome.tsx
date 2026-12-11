import { ArrowUp } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { BrandLogo } from '../../components/brand-logo';
import { CookiePreferencesLink } from './cookie-consent';
import { SitePageLinks } from './public-content';
import {
  COMPANY,
  LEGAL_TEXTS,
  SITE_CAMPAIGNS,
  SITE_ENTRY_PATHS,
  SOCIAL_NETWORKS,
  legalPath,
  sectionHref,
  siteNav,
  type SiteCampaign,
} from './site-content';
import { SiteHeaderBar } from './site-nav';

// Encabezado y pie de la vitrina (B22A; B22B; ajuste de la vitrina, 12/2026): barra de campaña
// solo con una campaña aprobada, menú principal y pie de cinco grupos que identifica a la empresa
// (17.18).

function CampaignBar({ campaign }: { readonly campaign: SiteCampaign }): JSX.Element {
  return (
    <div className="bg-brand-panel text-brand-panel-foreground">
      <p className="site-frame py-1.5 text-center text-xs">
        Campañas de ARZA TECH ·{' '}
        <Link href={campaign.href} className="font-medium underline underline-offset-4">
          {campaign.title}
        </Link>
      </p>
    </div>
  );
}

export function SiteHeader(): JSX.Element {
  const campaign = SITE_CAMPAIGNS[0];
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      {campaign === undefined ? null : <CampaignBar campaign={campaign} />}
      <SiteHeaderBar
        items={siteNav(SITE_CAMPAIGNS)}
        logo={
          <Link href="/" aria-label="ARZA ONE, inicio" className="shrink-0 text-foreground">
            <BrandLogo className="h-5 w-auto sm:h-6" />
          </Link>
        }
      />
    </header>
  );
}

function SocialIcon({ path }: { readonly path: string }): JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4"
    >
      <path d={path} />
    </svg>
  );
}

/** Redes de la empresa con su perfil oficial; las que aún no lo tienen no se muestran. */
function SocialLinks(): JSX.Element | null {
  const linked = SOCIAL_NETWORKS.filter((network) => network.url !== null);
  if (linked.length === 0) return null;
  return (
    <ul aria-label="Redes sociales" className="flex flex-wrap gap-2">
      {linked.map((network) => (
        <li key={network.name}>
          <a
            href={network.url ?? undefined}
            rel="noopener noreferrer"
            target="_blank"
            className="inline-flex size-11 items-center justify-center rounded-full border text-muted-foreground hover-invert"
          >
            <SocialIcon path={network.icon} />
            <span className="sr-only">{`${network.name} (se abre en otra pestaña)`}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

interface FooterLink {
  readonly href: string;
  readonly label: string;
}

const COMPANY_LINKS: readonly FooterLink[] = [
  { href: sectionHref('servicios'), label: 'Servicios' },
  ...(SITE_CAMPAIGNS.length > 0
    ? [{ href: sectionHref('campanas'), label: 'Campañas y ofertas' }]
    : []),
  { href: SITE_ENTRY_PATHS.project, label: 'Proyectos' },
  { href: SITE_ENTRY_PATHS.news, label: 'Noticias' },
  { href: sectionHref('contacto'), label: 'Contacto' },
];

const FOOTER_COLUMNS: readonly { readonly title: string; readonly links: readonly FooterLink[] }[] =
  [
    { title: 'Empresa', links: COMPANY_LINKS },
    {
      title: 'Producto',
      links: [
        { href: sectionHref('plataforma'), label: 'Explorar ARZA ONE' },
        { href: '/iniciar-sesion', label: 'Iniciar sesión' },
        { href: '/iniciar-sesion', label: 'Portal de clientes' },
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

const FOOTER_LINK = 'py-1 text-muted-foreground hover:text-foreground';

function FooterColumns(): JSX.Element {
  return (
    <>
      {FOOTER_COLUMNS.map((column) => (
        <nav key={column.title} aria-label={column.title} className="flex flex-col gap-1 text-sm">
          <span className="mb-1 font-medium">{column.title}</span>
          {column.links.map((link) => (
            <Link key={link.label} href={link.href} className={FOOTER_LINK}>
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
    <div className="site-frame flex flex-col gap-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <p>
        © {new Date().getFullYear()} {COMPANY.legalName} · NIT {COMPANY.taxId} · {COMPANY.address} ·{' '}
        {COMPANY.email} · {COMPANY.phone}
      </p>
      <a
        href="#inicio"
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-medium text-foreground hover:text-primary"
      >
        Volver arriba
        <ArrowUp aria-hidden="true" className="size-4" />
      </a>
    </div>
  );
}

export function SiteFooter(): JSX.Element {
  return (
    <footer className="border-t bg-card">
      <div className="site-frame grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="flex flex-col gap-4">
          <BrandLogo className="h-6 w-auto self-start text-foreground" />
          <p className="text-sm text-muted-foreground">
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
