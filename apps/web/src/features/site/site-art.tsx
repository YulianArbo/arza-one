import { cn } from '@arza/ui';
import Image, { type StaticImageData } from 'next/image';
import type { JSX } from 'react';

import buzon from './media/buzon.webp';
import ciudadDia from './media/ciudad-dia.webp';
import ciudadNoche from './media/ciudad-noche.webp';
import comunidad from './media/comunidad.webp';
import consultoria from './media/consultoria.webp';
import datos from './media/datos.webp';
import demo from './media/demo.webp';
import demostracion from './media/demostracion.webp';
import firma from './media/firma.webp';
import indicadores from './media/indicadores.webp';
import lanzamiento from './media/lanzamiento.webp';
import movil from './media/movil.webp';
import noticias from './media/noticias.webp';
import nube from './media/nube.webp';
import pila from './media/pila.webp';
import portal from './media/portal.webp';
import puente from './media/puente.webp';
import saas from './media/saas.webp';
import software from './media/software.webp';
import soporte from './media/soporte.webp';
import verificar from './media/verificar.webp';

// Ilustraciones propias de la vitrina (12/2026): modeladas en 3D para ARZA ONE, con su avatar YU.
// No hay fotos de banco ni personas reales; cómo se hacen está en media/LEAME.md.

const ART = {
  buzon,
  ciudadDia,
  ciudadNoche,
  comunidad,
  consultoria,
  datos,
  demo,
  demostracion,
  firma,
  indicadores,
  lanzamiento,
  movil,
  noticias,
  nube,
  pila,
  portal,
  puente,
  saas,
  software,
  soporte,
  verificar,
} satisfies Record<string, StaticImageData>;

export type SiteArtName = keyof typeof ART;

/** Una ilustración que llena su marco; el marco pone el tamaño y `relative`. */
export function SiteArt(props: {
  readonly name: SiteArtName;
  /** Vacío cuando la imagen solo acompaña al texto que tiene al lado. */
  readonly alt?: string;
  readonly sizes: string;
  /** Solo la de la primera pantalla. */
  readonly first?: boolean;
  readonly className?: string;
}): JSX.Element {
  return (
    <Image
      src={ART[props.name]}
      alt={props.alt ?? ''}
      fill
      sizes={props.sizes}
      {...(props.first === true ? { preload: true, fetchPriority: 'high' as const } : {})}
      className={cn('object-cover', props.className)}
    />
  );
}
