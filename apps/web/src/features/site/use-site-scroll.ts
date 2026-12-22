'use client';

import { useEffect, useState, type RefObject } from 'react';

// Lectura de la portada (ajuste de la vitrina, 12/2026). La línea de avance se pinta sin
// re-renderizar: cada desplazamiento solo cambia su transform, una vez por cuadro.

/** Altura real del encabezado, para que los anclajes y el foco no queden tapados. */
const HEADER_HEIGHT_VAR = '--site-header-height';

/** Franja de lectura: la sección que cruza el 35 % superior de la pantalla es la actual. */
const READING_LINE = '-35% 0px -60% 0px';

/** La sección de la portada que se está leyendo; null en la portada o fuera de la página de inicio. */
export function useActiveSection(sections: readonly string[], enabled: boolean): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = sections.join(' ');
  useEffect(() => {
    if (!enabled) return undefined;
    const targets = key
      .split(' ')
      .map((id) => document.getElementById(id))
      .filter((element) => element !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
        if (window.scrollY < (targets[0]?.offsetTop ?? 0) / 2) setActive(null);
      },
      { rootMargin: READING_LINE },
    );
    for (const target of targets) observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [key, enabled]);
  return enabled ? active : null;
}

function paintProgress(bar: HTMLElement): void {
  const root = document.documentElement;
  const room = root.scrollHeight - window.innerHeight;
  // Si todo cabe en la pantalla no hay nada que avanzar: la línea no se muestra.
  bar.style.opacity = room > 0 ? '1' : '0';
  const ratio = room > 0 ? Math.min(1, Math.max(0, window.scrollY / room)) : 0;
  bar.style.transform = `scaleX(${String(ratio)})`;
}

/** Altura real del encabezado en una variable de CSS: la usa scroll-padding-top (globals.css). */
export function useHeaderHeight(inner: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const header = inner.current?.closest('header');
    if (header === null || header === undefined) return undefined;
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty(
        HEADER_HEIGHT_VAR,
        `${String(header.offsetHeight)}px`,
      );
    });
    observer.observe(header);
    return () => {
      observer.disconnect();
    };
  }, [inner]);
}

/** Marca el encabezado mientras está sobre la foto de la portada: ahí va transparente (globals.css). */
export function useHeaderOverPhoto(inner: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const header = inner.current?.closest('header');
    if (header === null || header === undefined) return undefined;
    const mark = (): void => {
      header.dataset['top'] = String(window.scrollY < 24);
    };
    mark();
    window.addEventListener('scroll', mark, { passive: true });
    return () => {
      window.removeEventListener('scroll', mark);
    };
  }, [inner]);
}

/** Avance de lectura de la portada. */
export function useScrollProgress(bar: RefObject<HTMLElement | null>, enabled: boolean): void {
  useEffect(() => {
    const element = bar.current;
    if (!enabled || element === null) return undefined;
    let frame = 0;
    const schedule = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        paintProgress(element);
      });
    };
    // El contenido cambia de alto (publicaciones, formularios): se recalcula al crecer la página.
    const content = new ResizeObserver(schedule);
    content.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      content.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [bar, enabled]);
}
