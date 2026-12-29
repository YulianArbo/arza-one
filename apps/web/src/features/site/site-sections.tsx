import { cn } from '@arza/ui';
import Link from 'next/link';
import { Fragment, type JSX, type ReactNode } from 'react';

import { cssVars } from './css-vars';
import { GoIcon } from './site-icons';

// Piezas comunes de la vitrina «Retícula viva» (12/2026): títulos, cabeceras, botones y anclas.

/** Título de sección: sus palabras llegan una por una, sin cambiar lo que leen los lectores. */
export function SiteTitle(props: {
  readonly id?: string;
  readonly children: string;
  readonly className?: string;
}): JSX.Element {
  return (
    <h2 id={props.id} data-enter="title" className={cn('site-title', props.className)}>
      {props.children.split(' ').map((word, index) => (
        <Fragment key={`${word}-${String(index)}`}>
          {index === 0 ? null : ' '}
          <span className="site-word" style={cssVars({ '--k': index })}>
            {word}
          </span>
        </Fragment>
      ))}
    </h2>
  );
}

export function SectionHead(props: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="site-head">
      <SiteTitle id={props.id}>{props.title}</SiteTitle>
      <p data-enter="text" className="site-lead">
        {props.children}
      </p>
    </div>
  );
}

export type SiteButtonKind = 'main' | 'white' | 'soft' | 'line';

export function siteButton(kind: SiteButtonKind): string {
  return `site-btn site-btn-${kind}`;
}

/** Acción que lleva a otra parte; el botón principal y el blanco traen la flecha. */
export function SiteAction(props: {
  readonly href: string;
  readonly kind: SiteButtonKind;
  readonly children: string;
  readonly className?: string;
}): JSX.Element {
  return (
    <Link href={props.href} className={cn(siteButton(props.kind), props.className)}>
      {props.children}
      {props.kind === 'main' || props.kind === 'white' ? <GoIcon /> : null}
    </Link>
  );
}

/** Direcciones públicas anteriores (por ejemplo /#noticias) que ahora caen en esta sección. */
export function OldAnchors(props: { readonly ids: readonly string[] }): JSX.Element {
  return (
    <>
      {props.ids.map((id) => (
        <span key={id} id={id} className="site-anchor" />
      ))}
    </>
  );
}
