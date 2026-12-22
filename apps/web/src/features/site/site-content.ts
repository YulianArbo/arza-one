import type { EntryKind, SiteContentKind, SiteService, SiteSocialNetwork } from '@arza/contracts';

import { ABOUT_PATH } from './about-content';

// Contenido de la vitrina (B22A, boceto final aprobado; ajuste de la vitrina, 12/2026). Los datos
// de la empresa los edita el dueño del producto en la plataforma; no se inventan.

/**
 * Nombre de la empresa mientras llegan sus datos (vitrina inmersiva, 12/2026). El NIT, la dirección,
 * el teléfono, WhatsApp, el correo, el horario y las redes se editan en la plataforma (Sitio web ›
 * Datos de la empresa) y llegan de /v1/public/profile; lo vacío no se muestra.
 */
export const COMPANY = { legalName: 'ARZA TECH S.A.S.' } as const;

/** Título y resumen de la portada para buscadores y para la tarjeta al compartir el enlace. */
export const SITE_SUMMARY = {
  title: 'ARZA ONE · Su empresa, conectada de la A a la Z',
  description:
    'Documentos, proyectos, clientes, contratos y talento humano en una plataforma hecha para Colombia, de ARZA TECH S.A.S.',
} as const;

export interface SocialNetwork {
  /** Red en los datos de la empresa; «whatsapp» se arma con el número. */
  readonly key: SiteSocialNetwork | 'whatsapp';
  readonly name: string;
  /** Trazo del ícono (24 × 24), dibujado para la vitrina. */
  readonly icon: string;
}

export const SOCIAL_NETWORKS: readonly SocialNetwork[] = [
  {
    key: 'facebook',
    name: 'Facebook',
    icon: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z',
  },
  {
    key: 'instagram',
    name: 'Instagram',
    icon: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zM16 11.4A4 4 0 1 1 12.6 8 4 4 0 0 1 16 11.4zM17.5 6.5h.01',
  },
  { key: 'x', name: 'X', icon: 'M4 4l16 16M20 4 4 20' },
  {
    key: 'linkedin',
    name: 'LinkedIn',
    icon: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  },
  {
    key: 'whatsapp',
    name: 'WhatsApp',
    icon: 'M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z',
  },
  {
    key: 'youtube',
    name: 'YouTube',
    icon: 'M22.5 6.4a2.8 2.8 0 0 0-1.9-2C18.8 4 12 4 12 4s-6.8 0-8.6.5a2.8 2.8 0 0 0-1.9 2A29 29 0 0 0 1 12a29 29 0 0 0 .5 5.6 2.8 2.8 0 0 0 1.9 2c1.8.4 8.6.4 8.6.4s6.8 0 8.6-.5a2.8 2.8 0 0 0 1.9-2A29 29 0 0 0 23 12a29 29 0 0 0-.5-5.6zM9.8 15.5V8.5l5.7 3.5z',
  },
  {
    key: 'tiktok',
    name: 'TikTok',
    icon: 'M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 2.5 2.5 4.5 5 5',
  },
];

/**
 * Campaña de la vitrina: oferta, invitación a una demostración, evento o novedad. Solo se publica
 * con contenido aprobado por Comercial (título, propósito, destino y, si aplica, vigencia).
 */
export interface SiteCampaign {
  /** Clase visible: «Oferta», «Evento», «Novedad». */
  readonly kind: string;
  readonly title: string;
  readonly text: string;
  readonly href: string;
  readonly action: string;
}

/**
 * Campañas aprobadas. Vacía: no se muestran la barra superior, la sección ni su enlace del menú.
 * Los ejemplos del boceto son ilustrativos y no se publican.
 */
export const SITE_CAMPAIGNS: readonly SiteCampaign[] = [];

export interface SiteNavItem {
  /** Id de la sección de la portada; la línea de avance marca la que se está leyendo. */
  readonly section: string;
  readonly label: string;
  /** Página propia, si la tiene; sin ella el enlace baja hasta la sección. */
  readonly page?: string;
}

const NAV_ITEMS: readonly SiteNavItem[] = [
  { section: 'plataforma', label: 'Plataforma' },
  { section: 'servicios', label: 'Servicios' },
  { section: 'nosotros', label: 'Nosotros', page: ABOUT_PATH },
  { section: 'campanas', label: 'Campañas' },
  { section: 'recursos', label: 'Recursos' },
  { section: 'atencion', label: 'Atención' },
];

/** Menú principal; «Campañas» solo aparece si hay alguna aprobada. */
export function siteNav(campaigns: readonly SiteCampaign[]): readonly SiteNavItem[] {
  return NAV_ITEMS.filter((item) => item.section !== 'campanas' || campaigns.length > 0);
}

export function navHref(item: SiteNavItem): string {
  return item.page ?? sectionHref(item.section);
}

export function sectionHref(section: string): string {
  return `/#${section}`;
}

/** Servicios de ARZA TECH; el nombre sale del formulario de cotización (contratos). */
export const SERVICES: readonly { readonly key: SiteService; readonly text: string }[] = [
  { key: 'custom_software', text: 'Web, móvil, portales y comercio electrónico.' },
  { key: 'digital_consulting', text: 'Diagnóstico de madurez y hoja de ruta.' },
  { key: 'cloud', text: 'Migración, operación y monitoreo.' },
  { key: 'saas', text: 'Productos propios por suscripción, como ARZA ONE.' },
  { key: 'support', text: 'Mesa de ayuda y mantenimiento evolutivo.' },
];

/** Parámetro de la dirección que deja elegido el servicio en el formulario de cotización. */
export const QUOTE_SERVICE_PARAM = 'servicio';

/** Lleva al formulario de cotización con el servicio ya elegido. */
export function quoteHref(service: SiteService): string {
  return `/?${QUOTE_SERVICE_PARAM}=${service}#cotizar`;
}

export interface LegalText {
  readonly slug: string;
  readonly title: string;
}

/**
 * Textos legales del pie de página (numeral 20.2). Se leen publicados de la API (B41); la política
 * de tratamiento («privacidad») vive en Privacidad.
 */
export const LEGAL_TEXTS: readonly LegalText[] = [
  { slug: 'terminos', title: 'Términos y condiciones' },
  { slug: 'privacidad', title: 'Política de tratamiento de datos' },
  { slug: 'cookies', title: 'Política de cookies' },
  { slug: 'derechos-del-titular', title: 'Derechos del titular' },
  { slug: 'seguridad', title: 'Seguridad y divulgación responsable' },
  { slug: 'avisos-de-terceros', title: 'Avisos de software de terceros' },
  { slug: 'terminos-de-la-plataforma', title: 'Términos de uso de la plataforma' },
];

export function legalPath(text: LegalText): string {
  return `/legal/${text.slug}`;
}

/** Dónde se ve cada clase de contenido publicado (B49, E6 y E7). */
export const SITE_ENTRY_PATHS: Readonly<Record<EntryKind, string>> = {
  project: '/proyectos',
  news: '/noticias',
  faq: '/preguntas-frecuentes',
};

/** La dirección de un resultado del chat público (B49, E7). */
export function siteContentPath(content: {
  readonly kind: SiteContentKind;
  readonly slug: string;
}): string {
  const base = content.kind === 'page' ? '' : SITE_ENTRY_PATHS[content.kind];
  return `${base}/${content.slug}`;
}

export function entryImagePath(id: string): string {
  return `/v1/public/entries/${id}/image`;
}
