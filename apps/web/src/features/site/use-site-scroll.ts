'use client';

import { useEffect, useState, type RefObject } from 'react';

// Lectura de la portada (12/2026): qué sección se está leyendo y si la página ya bajó.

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

/** Marca el encabezado de cristal cuando la página ya bajó: se ciñe y su sombra se nota más. */
export function useHeaderAtTop(inner: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const header = inner.current?.closest('header');
    if (header === null || header === undefined) return undefined;
    const mark = (): void => {
      header.dataset['top'] = String(window.scrollY <= 12);
    };
    mark();
    window.addEventListener('scroll', mark, { passive: true });
    return () => {
      window.removeEventListener('scroll', mark);
    };
  }, [inner]);
}
