import { cn } from '@arza/ui';
import type { JSX } from 'react';

// Fotos de la vitrina (12/2026): archivos propios en public/vitrina, en los dos azules de la marca,
// con WebP y JPG en varios anchos. Su origen y licencia van en docs/vitrina/fotos-fuentes.md.

const WIDE = [640, 1100, 1600] as const;
/** Las verticales miden menos de 1.600 px de ancho. */
const TALL = [640, 1100] as const;

const PHOTOS = {
  agenda: { alt: 'Agenda mensual abierta sobre un escritorio', size: [1600, 1071] },
  codigo: { alt: 'Programador escribiendo código frente a su monitor', size: [1065, 1600] },
  equipo: { alt: 'Equipo de desarrollo programando en sus portátiles', size: [1600, 1295] },
  firma: { alt: 'Manos firmando un documento', size: [1071, 1600] },
  portal: { alt: 'Persona trabajando en un portátil junto a una ventana', size: [1088, 1600] },
  programando: { alt: 'Dos personas programando frente a sus monitores', size: [1600, 1067] },
  socios: { alt: 'Dos socios revisando un contrato en una reunión', size: [1600, 900] },
  talento: { alt: 'Equipo de trabajo reunido frente a un portátil', size: [1600, 900] },
} as const;

export type SitePhotoName = keyof typeof PHOTOS;

function sources(name: SitePhotoName, type: 'jpg' | 'webp'): string {
  const widths = PHOTOS[name].size[0] === 1600 ? WIDE : TALL;
  return widths.map((w) => `/vitrina/${name}-${String(w)}.${type} ${String(w)}w`).join(', ');
}

/** Llena su marco; el marco pone el tamaño y el recorte. */
export function SitePhoto(props: {
  readonly name: SitePhotoName;
  readonly sizes: string;
  /** Solo la de la primera pantalla. */
  readonly first?: boolean;
  /** Cuando acompaña a un texto que ya lo dice todo. */
  readonly decorative?: boolean;
  readonly className?: string;
}): JSX.Element {
  const { alt, size } = PHOTOS[props.name];
  return (
    <picture className={cn('site-photo block size-full', props.className)}>
      <source type="image/webp" srcSet={sources(props.name, 'webp')} sizes={props.sizes} />
      <img
        src={`/vitrina/${props.name}-1100.jpg`}
        srcSet={sources(props.name, 'jpg')}
        sizes={props.sizes}
        width={size[0]}
        height={size[1]}
        alt={props.decorative === true ? '' : alt}
        className="size-full object-cover"
        decoding="async"
        {...(props.first === true ? { fetchPriority: 'high' as const } : { loading: 'lazy' })}
      />
    </picture>
  );
}

/** La franja inclinada del logotipo, detrás de afiches y portadas. */
export function SiteStripe(props: { readonly colors: readonly [string, string] }): JSX.Element {
  return (
    <svg
      viewBox="0 0 800 900"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
      className="site-stripe"
    >
      <path d="M430 -40h190L250 940H60z" fill={props.colors[0]} />
      <path d="M640 -40h110L380 940H270z" fill={props.colors[1]} />
    </svg>
  );
}
