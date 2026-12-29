'use client';

import { useEffect, useState, type RefObject } from 'react';

import { reducedMotion } from './site-motion';

// Desplazamiento de lado de «Se ajusta a las reglas de cada país» (vitrina «Retícula viva»,
// 12/2026). Si el bloque completo cabe en la pantalla, queda fijo y las tarjetas pasan al bajar; si
// no cabe, en pantallas angostas o con movimiento reducido, es un carrusel que se desliza.

const WIDE = 1020;
/** Aire del bloque fijo: el del encabezado y el de abajo (site.css, site-rules-pin). */
const PIN_PADDING = 120;

interface Parts {
  readonly section: HTMLElement;
  readonly pin: HTMLElement;
  readonly track: HTMLElement;
  readonly bar: HTMLElement;
}

/** Las piezas se buscan por su clase dentro de la sección. */
function partsOf(section: HTMLElement): Parts | null {
  const pin = section.querySelector<HTMLElement>('.site-rules-pin');
  const track = section.querySelector<HTMLElement>('.site-rules-track');
  const bar = section.querySelector<HTMLElement>('.site-rules-bar i');
  return pin && track && bar ? { section, pin, track, bar } : null;
}

function fits({ pin }: Parts): boolean {
  if (window.innerWidth <= WIDE || reducedMotion()) return false;
  let height = PIN_PADDING;
  for (const child of pin.children) height += (child as HTMLElement).offsetHeight;
  return height <= window.innerHeight;
}

/** Cuánto se corren las tarjetas para que la última quede completa. */
function travel(track: HTMLElement): number {
  return Math.max(0, track.scrollWidth - track.clientWidth);
}

/** Pone las tarjetas donde va la lectura y devuelve el avance, de 0 a 1. */
function follow({ section, track, bar }: Parts, pinned: boolean): number {
  const distance = travel(track);
  if (distance === 0) return 0;
  if (!pinned) return Math.min(1, track.scrollLeft / distance);
  const done = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / distance));
  track.style.transform = `translate3d(${String(-done * distance)}px, 0, 0)`;
  bar.style.transform = `scaleX(${String(done)})`;
  return done;
}

/** Decide si queda fijo y le da a la sección el alto que pide el recorrido. */
function settle(parts: Parts): boolean {
  const pinned = fits(parts);
  parts.section.style.height = pinned ? `calc(100vh + ${String(travel(parts.track))}px)` : '';
  if (!pinned) parts.track.style.transform = '';
  return pinned;
}

/** Lleva a una tarjeta: con la página si el bloque está fijo; si no, con el carrusel. */
function goTo({ section, track }: Parts, pinned: boolean, index: number): void {
  const last = track.children.length - 1;
  const to = (travel(track) * Math.min(last, Math.max(0, index))) / last;
  const behavior = reducedMotion() ? 'auto' : 'smooth';
  if (pinned) window.scrollTo({ top: section.offsetTop + to, behavior });
  else track.scrollTo({ left: to, behavior });
}

function listen(parts: Parts, pinned: boolean, paint: () => void, measure: () => void) {
  const { track } = parts;
  // Con el teclado se llega a una tarjeta que aún no se ve: la página la trae.
  const reveal = (event: FocusEvent): void => {
    const index = [...track.children].findIndex((card) => card.contains(event.target as Node));
    if (pinned && index >= 0) goTo(parts, pinned, index);
  };
  window.addEventListener('scroll', paint, { passive: true });
  window.addEventListener('resize', measure);
  track.addEventListener('scroll', paint, { passive: true });
  track.addEventListener('focusin', reveal);
  return () => {
    window.removeEventListener('scroll', paint);
    window.removeEventListener('resize', measure);
    track.removeEventListener('scroll', paint);
    track.removeEventListener('focusin', reveal);
  };
}

export interface SideScroll {
  readonly pinned: boolean;
  readonly index: number;
  readonly go: (index: number) => void;
}

export function useSideScroll(section: RefObject<HTMLElement | null>): SideScroll {
  const [pinned, setPinned] = useState(false);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const parts = section.current === null ? null : partsOf(section.current);
    if (parts === null) return undefined;
    const paint = (): void => {
      setIndex(Math.round(follow(parts, pinned) * (parts.track.children.length - 1)));
    };
    const measure = (): void => {
      setPinned(settle(parts));
      paint();
    };
    measure();
    return listen(parts, pinned, paint, measure);
  }, [section, pinned]);
  const go = (next: number): void => {
    const parts = section.current === null ? null : partsOf(section.current);
    if (parts !== null) goTo(parts, pinned, next);
  };
  return { pinned, index, go };
}
