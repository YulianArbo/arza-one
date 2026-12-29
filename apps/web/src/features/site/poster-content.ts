import type { SitePhotoName } from './site-photo';
import { quoteHref, sectionHref } from './site-content';

// Afiches de la portada (vitrina «Retícula viva», 12/2026). Textos de la vitrina, aprobados por el
// propietario: se cambian aquí. Los anuncios con vigencia van en el tablero y se publican en
// «Comunicados» para clientes.

export const LOGIN_PATH = '/iniciar-sesion';

interface PosterAction {
  readonly href: string;
  readonly label: string;
}

export interface Poster {
  readonly title: string;
  readonly text: string;
  readonly actions: readonly [PosterAction, PosterAction];
  readonly photo: SitePhotoName;
  readonly color: string;
  readonly stripe: readonly [string, string];
}

const NAVY = 'var(--site-navy)';
const SUPPORT = 'var(--site-support)';
const BLUE = 'var(--site-blue)';

const QUOTE: PosterAction = { href: sectionHref('cotizar'), label: 'Solicitar cotización' };
const LOGIN: PosterAction = { href: LOGIN_PATH, label: 'Ingresar a plataforma' };

export const POSTERS: readonly Poster[] = [
  {
    title: 'Cotice, contrate y firme sin imprimir una hoja.',
    text: 'ARZA ONE está en pruebas privadas. Reserve una demostración y véala con los procesos de su empresa.',
    actions: [{ href: quoteHref('saas'), label: 'Reservar demostración' }, LOGIN],
    photo: 'firma',
    color: NAVY,
    stripe: [SUPPORT, BLUE],
  },
  {
    title: 'Un documento firmado que cualquiera puede comprobar.',
    text: 'Cada contrato queda sellado con fecha, hora y un código. Quien lo reciba lo verifica en el sitio, sin crear cuenta.',
    actions: [{ href: sectionHref('verificar'), label: 'Ver cómo se verifica' }, QUOTE],
    photo: 'socios',
    color: BLUE,
    stripe: ['#2e77ff', NAVY],
  },
  {
    title: 'Su cliente ve el avance sin llamarle.',
    text: 'Cada cliente entra a su portal y encuentra los documentos, las fases del proyecto y sus solicitudes al día.',
    actions: [QUOTE, LOGIN],
    photo: 'equipo',
    color: SUPPORT,
    stripe: [NAVY, BLUE],
  },
  {
    title: 'Plazos en días hábiles, con los festivos de Colombia.',
    text: 'Las peticiones, quejas y reclamos se radican en el sitio y el plazo se cuenta solo. Nadie hace cuentas a mano.',
    actions: [QUOTE, { href: sectionHref('paises'), label: 'Ver cómo funciona' }],
    photo: 'agenda',
    color: NAVY,
    stripe: [BLUE, SUPPORT],
  },
];
