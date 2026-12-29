'use client';

import { useEffect, useRef, useState, type JSX, type RefObject } from 'react';

import { cssVars } from './css-vars';
import { SHOWCASE_CHAPTERS, type ShowcaseChapter } from './showcase-content';
import { SitePhoto, SiteStripe } from './site-photo';
import { SectionHead } from './site-sections';

// Plataforma por capítulos (vitrina «Retícula viva», 12/2026): en escritorio el afiche queda fijo y
// cambia, con el barrido de la portada, según el capítulo que se lee; en pantallas angostas cada
// capítulo trae el suyo. Sin JavaScript se ve el primero y todos los textos.

/** El capítulo que cruza el centro de la pantalla y el que estaba antes. */
function useChapter(): {
  readonly now: number;
  readonly before: number;
  readonly list: RefObject<HTMLOListElement | null>;
} {
  const [shown, setShown] = useState({ now: 0, before: -1 });
  const list = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    const chapters = list.current?.children ?? [];
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const next = Number(entry.target.getAttribute('data-index'));
          setShown((last) => (last.now === next ? last : { now: next, before: last.now }));
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const chapter of chapters) observer.observe(chapter);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { ...shown, list };
}

function ChapterPoster(props: {
  readonly chapter: ShowcaseChapter;
  readonly state?: 'on' | 'was' | 'off';
}): JSX.Element {
  const { chapter, state } = props;
  return (
    <div
      aria-hidden={state === undefined || state === 'on' ? undefined : true}
      data-state={state}
      className="site-frame-photo"
      style={cssVars({ '--poster': chapter.color })}
    >
      <SiteStripe colors={chapter.stripe} />
      <p key={state} className={state === 'on' ? 'site-swap' : undefined}>
        {chapter.phrase}
      </p>
      <SitePhoto name={chapter.photo} sizes="(min-width: 64rem) 45vw, 88vw" />
    </div>
  );
}

function Chapter(props: {
  readonly chapter: ShowcaseChapter;
  readonly index: number;
  readonly current: boolean;
}): JSX.Element {
  const { chapter } = props;
  return (
    <li
      data-index={props.index}
      aria-current={props.current ? 'step' : undefined}
      className="site-chapter"
    >
      <h3 className="text-2xl leading-tight sm:text-[1.6875rem]">{chapter.title}</h3>
      <p className="mt-3 max-w-[32em] text-muted-foreground">{chapter.text}</p>
      <ul className="mt-4">
        {chapter.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <div className="mt-6 overflow-hidden rounded-md lg:hidden">
        <ChapterPoster chapter={chapter} />
      </div>
    </li>
  );
}

export function PlatformShowcase(): JSX.Element {
  const { now, before, list } = useChapter();
  return (
    <section
      aria-labelledby="plataforma-titulo"
      id="plataforma"
      className="site-section bg-(--site-tint)"
    >
      <div className="site-frame">
        <SectionHead
          id="plataforma-titulo"
          title="Una plataforma, cada área de la empresa en su lugar."
        >
          Cada módulo comparte los mismos clientes, documentos y permisos. Lo que hace ventas lo ve
          contratos, y lo que firma el cliente queda en su portal.
        </SectionHead>
        <div className="grid gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ol ref={list}>
            {SHOWCASE_CHAPTERS.map((chapter, index) => (
              <Chapter key={chapter.key} chapter={chapter} index={index} current={index === now} />
            ))}
          </ol>
          <div className="hidden lg:block">
            <div className="site-stage">
              {SHOWCASE_CHAPTERS.map((chapter, index) => (
                <ChapterPoster
                  key={chapter.key}
                  chapter={chapter}
                  state={index === now ? 'on' : index === before ? 'was' : 'off'}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
