import type { SitePhotoName } from './site-photo';

// Capítulos de la plataforma en la vitrina («Retícula viva», 12/2026): textos aprobados por el
// propietario, sin datos ni códigos de documentos.

export interface ShowcaseChapter {
  readonly key: string;
  readonly title: string;
  readonly text: string;
  readonly points: readonly [string, string];
  /** La frase grande del afiche. */
  readonly phrase: string;
  readonly photo: SitePhotoName;
  readonly color: string;
  readonly stripe: readonly [string, string];
}

const NAVY = 'var(--site-navy)';
const SUPPORT = 'var(--site-support)';
const BLUE = 'var(--site-blue)';

export const SHOWCASE_CHAPTERS: readonly ShowcaseChapter[] = [
  {
    key: 'comercial',
    title: 'Cotice y haga seguimiento a cada oportunidad.',
    text: 'De prospecto a negocio ganado en un tablero. Cada cotización guarda versiones, vigencia y quién la aprobó.',
    points: ['Cotizaciones con numeración y vigencia', 'Terceros y contactos en un solo registro'],
    phrase: 'Cotice y gane.',
    photo: 'socios',
    color: NAVY,
    stripe: [SUPPORT, BLUE],
  },
  {
    key: 'contratos',
    title: 'Firme contratos sin imprimir ni escanear.',
    text: 'El contrato sale de la cotización aprobada. Las partes firman en línea y el documento queda sellado con fecha y hora.',
    points: ['Orden de firmantes y recordatorios', 'Verificación pública con código'],
    phrase: 'Firme sin papel.',
    photo: 'firma',
    color: BLUE,
    stripe: ['#2e77ff', NAVY],
  },
  {
    key: 'talento',
    title: 'La ficha de cada colaborador, al día.',
    text: 'Contrato, cargo, novedades y vacaciones en días hábiles. Se consulta por cédula o nombre, con permisos por cargo.',
    points: ['Vacaciones contadas en días hábiles', 'Historial de cambios de cada ficha'],
    phrase: 'Su equipo, al día.',
    photo: 'talento',
    color: SUPPORT,
    stripe: [NAVY, BLUE],
  },
  {
    key: 'portal',
    title: 'Su cliente ve el avance sin pedirlo por correo.',
    text: 'Documentos compartidos, estado del proyecto y solicitudes, con su propio usuario.',
    points: ['Documentos y entregables compartidos', 'Avance por fases'],
    phrase: 'Su cliente, enterado.',
    photo: 'programando',
    color: NAVY,
    stripe: [BLUE, SUPPORT],
  },
  {
    key: 'atencion',
    title: 'Cada solicitud con su plazo legal a la vista.',
    text: 'Las peticiones, quejas y reclamos se radican en el sitio y el plazo se cuenta solo, descontando festivos.',
    points: ['Radicado y consulta pública', 'Alertas antes del vencimiento'],
    phrase: 'Responda a tiempo.',
    photo: 'agenda',
    color: BLUE,
    stripe: ['#2e77ff', NAVY],
  },
];
