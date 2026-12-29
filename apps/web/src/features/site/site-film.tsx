'use client';

import { cn } from '@arza/ui';
import { useRef, useState, type JSX } from 'react';

import { SiteIcon } from './site-icons';
import { SitePhoto } from './site-photo';

// Video de ARZA ONE presentado por YU (12/2026): hablado en español, con subtítulos en español y en
// inglés. No arranca solo ni se descarga hasta que el visitante lo pide. También sale en la vista
// previa de la plataforma, donde no están los estilos de la vitrina: aquí solo van utilidades.

const FILM_DESCRIPTION =
  'Video hablado de un minuto y once segundos. YU, el avatar de ARZA ONE, explica cómo la plataforma conecta procesos, datos y personas, y presenta los servicios de ARZA TECH. Tiene subtítulos en español y en inglés.';

/** Portada con el botón: una foto, para no descargar el video antes de tiempo. */
function FilmCover(props: { readonly onStart: () => void }): JSX.Element {
  return (
    <button
      type="button"
      onClick={props.onStart}
      className="absolute inset-0 flex cursor-pointer items-end text-left text-white"
    >
      <SitePhoto
        name="equipo"
        sizes="(min-width: 77.5rem) 77.5rem, 150vw"
        decorative
        className="absolute inset-0"
      />
      <span className="relative flex w-full items-center gap-4 bg-brand-navy p-5 sm:gap-6 sm:px-8">
        <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/50">
          <SiteIcon name="play" />
        </span>
        <span className="flex flex-col gap-1">
          <span className="text-lg font-semibold text-balance text-white">Vea ARZA ONE con YU</span>
          <span className="text-sm">1 min 11 s · Hablado, con subtítulos en español e inglés</span>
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
        'relative w-full overflow-hidden rounded-md bg-brand-navy sm:aspect-video',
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
