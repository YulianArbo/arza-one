'use client';

import type { JSX, ReactNode } from 'react';

import { cn } from '../lib/cn.js';
import { useModuleScope } from '../lib/module-scope.js';

export interface PageHeaderProps {
  readonly title: string;
  readonly description?: string | undefined;
  /** Acción principal de la pantalla, por ejemplo «Nueva solicitud». Una sola (B22A). */
  readonly action?: ReactNode;
  /** Línea breve sobre el título, por ejemplo el saludo del día. */
  readonly eyebrow?: ReactNode;
  /** Contenido corto bajo la descripción, por ejemplo el mensaje del día. */
  readonly children?: ReactNode;
  /** Estado del registro (`Badge`), en las fichas. */
  readonly status?: ReactNode;
  /** Foto o iniciales: solo en la ficha del colaborador y en la de usuarios. */
  readonly media?: ReactNode;
  /** Botones propios de la foto, dentro del encabezado: «Elegir foto» y «Quitar». */
  readonly mediaActions?: ReactNode;
}

/** Primera frase y el resto. Exige una palabra antes del punto: «S.A.S.» no termina la frase. */
function splitSentence(text: string): readonly [string, string] {
  const end = /[\p{Ll}\d»)]{2}\.(?=\s+[\p{Lu}¿«])/u.exec(text);
  if (end === null) return [text, ''];
  const at = end.index + end[0].length;
  return [text.slice(0, at), text.slice(at).trim()];
}

/** Dentro de un módulo: el color lleva solo nombre, descripción y estado; lo demás va debajo. */
function BandHeader(props: PageHeaderProps): JSX.Element {
  const { title, action, eyebrow, children, status, media, mediaActions } = props;
  const [brief, rest] = splitSentence(props.description ?? '');
  const hasNotes = Boolean(eyebrow) || rest !== '' || Boolean(children);
  return (
    <div className="arza-page-header flex flex-col gap-5">
      <div className={cn('arza-band', media ? 'arza-band-media' : null)}>
        {media}
        <div className="flex min-w-0 flex-col items-start gap-2">
          <h1 className="font-heading text-title font-semibold text-balance wrap-anywhere">
            {title}
          </h1>
          {brief === '' ? null : <p className="max-w-[72ch] font-medium">{brief}</p>}
          {status}
          {mediaActions}
        </div>
      </div>
      {hasNotes || action ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          {hasNotes ? (
            <div className="flex min-w-0 flex-col gap-2">
              {eyebrow ? <div className="text-sm text-muted-foreground">{eyebrow}</div> : null}
              {rest === '' ? null : (
                <p className="max-w-[90ch] text-[0.8125rem] text-muted-foreground">{rest}</p>
              )}
              {children}
            </div>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}

/** Los enlaces para clientes y el acceso: botones nuevos sin encabezado de color. */
const PLAIN_MODULES: ReadonlySet<string> = new Set(['enlaces', 'acceso']);

/**
 * Encabezado de página (figura 16.3, zona 3). En la plataforma y en el portal es la franja del
 * color del módulo (28 y 31/12/2026). En los enlaces para clientes y el acceso conserva la jerarquía
 * de B22B: título, descripción y la acción a la derecha, separados por un borde fino.
 */
export function PageHeader(props: PageHeaderProps): JSX.Element {
  const scope = useModuleScope();
  if (scope !== null && !PLAIN_MODULES.has(scope.module)) return <BandHeader {...props} />;
  const { title, description, action, eyebrow, children, status, media, mediaActions } = props;
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
      {media}
      <div className="flex min-w-0 flex-col gap-2">
        {eyebrow ? <div className="text-sm text-muted-foreground">{eyebrow}</div> : null}
        <h1 className="font-heading text-title font-semibold text-balance">{title}</h1>
        {description ? <p className="text-muted-foreground">{description}</p> : null}
        {status ? <div className="flex">{status}</div> : null}
        {mediaActions}
        {children}
      </div>
      {action}
    </div>
  );
}
