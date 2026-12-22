'use client';

import { cn } from '@arza/ui';
import { Play } from 'lucide-react';
import { useRef, useState, type JSX } from 'react';

import { SiteArt } from './site-art';

// Video de ARZA ONE presentado por YU (12/2026): hablado en español, con subtítulos en español y en
// inglés. No arranca solo ni se descarga hasta que el visitante lo pide.

const FILM_DESCRIPTION =
  'Video hablado de un minuto y once segundos. YU, el avatar de ARZA ONE, explica cómo la plataforma conecta procesos, datos y personas, y presenta los servicios de ARZA TECH. Tiene subtítulos en español y en inglés.';

/** Portada con el botón: una ilustración, para no descargar el video antes de tiempo. */
function FilmCover(props: { readonly onStart: () => void }): JSX.Element {
  return (
    <button
      type="button"
      onClick={props.onStart}
      className="site-film-start group absolute inset-0 flex items-end text-left text-white"
    >
      <SiteArt
        name="demo"
        sizes="(min-width: 87.5rem) 87.5rem, 150vw"
        className="object-[17%_50%]"
      />
      <span className="absolute inset-0 bg-linear-to-t from-brand-navy/90 via-brand-navy/30 to-transparent" />
      <span className="relative flex items-center gap-4 p-5 sm:gap-6 sm:p-10">
        <span className="site-film-play grid size-14 shrink-0 place-items-center rounded-full bg-action sm:size-20">
          <Play aria-hidden="true" className="size-6 fill-current sm:size-8" />
        </span>
        <span className="flex flex-col gap-1">
          <span className="text-section font-semibold text-balance">Vea ARZA ONE con YU</span>
          <span className="text-white/85">
            1 min 11 s · Hablado, con subtítulos en español e inglés
          </span>
        </span>
      </span>
    </button>
  );
}

export function SiteFilm(props: { readonly className?: string }): JSX.Element {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const start = (): void => {
    setStarted(true);
    // Si el navegador no puede reproducir, quedan los controles para reintentar.
    video.current?.play().catch(() => undefined);
    video.current?.focus();
  };
  return (
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-2xl bg-brand-navy sm:aspect-video',
        started ? 'aspect-video' : 'aspect-4/5',
        props.className,
      )}
    >
      <video
        ref={video}
        aria-label={FILM_DESCRIPTION}
        className="size-full"
        controls={started}
        playsInline
        preload="none"
        tabIndex={started ? 0 : -1}
      >
        <source src="/site/arza-one.mp4" type="video/mp4" />
        <source src="/site/arza-one.webm" type="video/webm" />
        <track kind="captions" src="/site/arza-one.es.vtt" srcLang="es" label="Español" />
        <track kind="subtitles" src="/site/arza-one.en.vtt" srcLang="en" label="English" />
      </video>
      {started ? null : <FilmCover onStart={start} />}
    </div>
  );
}
