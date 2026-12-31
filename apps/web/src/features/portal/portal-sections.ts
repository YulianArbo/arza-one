// Secciones del portal del cliente (boceto final de B22A, numeral 16.2: Inicio del cliente · Mis
// proyectos · Entregables por aprobar · Contratos y firmas · Facturas · Soporte · Documentos ·
// Usuarios de mi empresa · Mis datos y privacidad). Cada una dice qué permiso la muestra; la API
// decide igual en cada petición. Facturas llega con la facturación (B31).

import {
  ClipboardCheck,
  FileText,
  FolderKanban,
  Headset,
  Home,
  PenLine,
  ReceiptText,
  SquareUser,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface PortalSection {
  /** Parte de la dirección después de /portal; vacía para el inicio. */
  readonly slug: string;
  readonly label: string;
  readonly description: string;
  /** Permiso que la muestra en el menú; sin él, la sección no aparece. */
  readonly permission: string;
  /** Ícono del menú (B22B). */
  readonly icon: LucideIcon;
}

export const PORTAL_SECTIONS: readonly PortalSection[] = [
  {
    slug: '',
    label: 'Inicio',
    icon: Home,
    description: 'Su resumen.',
    permission: 'portal.project.read',
  },
  {
    slug: 'proyectos',
    icon: FolderKanban,
    label: 'Proyectos',
    description: 'Avance, hitos y entregables.',
    permission: 'portal.project.read',
  },
  {
    slug: 'por-aprobar',
    icon: ClipboardCheck,
    label: 'Por aprobar',
    description: 'Actas de entrega que esperan su decisión.',
    permission: 'portal.contract.read',
  },
  {
    slug: 'firmas',
    icon: PenLine,
    label: 'Contratos y firmas',
    description: 'Sus contratos y los documentos que requieren su firma.',
    permission: 'portal.contract.read',
  },
  {
    slug: 'facturas',
    icon: ReceiptText,
    label: 'Facturas',
    description: 'Facturas electrónicas emitidas a su empresa.',
    permission: 'portal.invoice.read',
  },
  {
    slug: 'soporte',
    icon: Headset,
    label: 'Soporte',
    description: 'Sus solicitudes, sus PQRSF y artículos de ayuda.',
    permission: 'portal.ticket.read',
  },
  {
    slug: 'documentos',
    icon: FileText,
    label: 'Documentos',
    description: 'Contratos y actas firmados, y lo que el equipo le compartió.',
    permission: 'portal.project.read',
  },
  {
    slug: 'usuarios',
    icon: Users,
    label: 'Usuarios',
    description: 'Las personas de su empresa en el portal.',
    permission: 'portal.user.manage',
  },
  {
    slug: 'mis-datos',
    icon: SquareUser,
    label: 'Mis datos',
    description: 'Sus datos, su copia y la privacidad.',
    permission: 'portal.personal_data.manage',
  },
];

export function portalPath(section: PortalSection): string {
  return section.slug === '' ? '/portal' : `/portal/${section.slug}`;
}

/** La sección de una dirección; una ficha pertenece a la suya. undefined si no existe. */
export function portalSectionAt(pathname: string): PortalSection | undefined {
  const slug = pathname.split('/')[2] ?? '';
  return PORTAL_SECTIONS.find((section) => section.slug === slug);
}

/** Nombre de una sección en los estilos (`data-module`, en packages/ui/src/styles/modules.css). */
export function portalModule(section: PortalSection | undefined): string {
  const slug = section?.slug ?? '';
  return `portal-${slug === '' ? 'inicio' : slug}`;
}

/** Lo que habla de proyectos en el Inicio lleva el color de Proyectos. */
export const PROJECTS_MODULE = portalModule(portalSectionAt('/portal/proyectos'));

/** A dónde vuelve cada página: la ficha, a su sección; la sección, al portal; el inicio, a ninguna. */
export function portalBack(
  pathname: string,
): { readonly href: string; readonly label: string } | null {
  const section = portalSectionAt(pathname);
  if (section === undefined || section.slug === '') return null;
  const isRecord = pathname.split('/').slice(3).some(Boolean);
  return isRecord
    ? { href: portalPath(section), label: `Volver a ${section.label}` }
    : { href: PORTAL_PATHS.home, label: 'Volver al portal' };
}

/** Rutas de las fichas del portal. */
export const PORTAL_PATHS = {
  home: '/portal',
  projects: '/portal/proyectos',
  project: (id: string) => `/portal/proyectos/${id}`,
  approvals: '/portal/por-aprobar',
  signatures: '/portal/firmas',
  support: '/portal/soporte',
  ticket: (id: string) => `/portal/soporte/${id}`,
  article: (id: string) => `/portal/soporte/ayuda/${id}`,
  documents: '/portal/documentos',
  users: '/portal/usuarios',
  myData: '/portal/mis-datos',
} as const;
