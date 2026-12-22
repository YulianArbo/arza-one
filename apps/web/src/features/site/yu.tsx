'use client';

import { cn } from '@arza/ui';
import { useEffect, useRef, type JSX, type RefObject } from 'react';

import faceSheet from './media/yu-cara.webp';
import bodySheet from './media/yu-cuerpo.webp';

// YU, el avatar de ARZA ONE (12/2026). Sigue el cursor con la mirada: cada lámina trae cinco giros
// a los lados por tres de altura y aquí solo se elige el cuadro. Con movimiento reducido o en
// pantallas táctiles mira al frente.

const COLUMNS = 5;
const ROWS = 3;
const CENTER = { column: 2, row: 1 } as const;
/** Distancia, en píxeles, a la que YU ya mira del todo hacia un lado. */
const REACH = 520;

const SHEETS = { face: faceSheet, body: bodySheet } as const;

function frameFor(offset: number, count: number): number {
  const ratio = Math.max(-1, Math.min(1, offset / REACH));
  return Math.round(((ratio + 1) / 2) * (count - 1));
}

function show(element: HTMLElement, column: number, row: number): void {
  element.style.backgroundPosition = `${String((column / (COLUMNS - 1)) * 100)}% ${String((row / (ROWS - 1)) * 100)}%`;
}

function useGaze(target: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
      return undefined;
    }
    let frame = 0;
    const look = (event: PointerEvent): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const element = target.current;
        if (element === null) return;
        const box = element.getBoundingClientRect();
        show(
          element,
          frameFor(event.clientX - (box.left + box.width / 2), COLUMNS),
          frameFor(event.clientY - (box.top + box.height / 3), ROWS),
        );
      });
    };
    window.addEventListener('pointermove', look, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', look);
    };
  }, [target]);
}

/** Decorativo: el texto o el botón que lo acompaña dice lo que hace falta. */
export function Yu(props: {
  readonly view: keyof typeof SHEETS;
  readonly className?: string;
}): JSX.Element {
  const element = useRef<HTMLSpanElement>(null);
  useGaze(element);
  return (
    <span
      ref={element}
      aria-hidden="true"
      className={cn('site-yu block bg-no-repeat', props.className)}
      style={{
        backgroundImage: `url(${SHEETS[props.view].src})`,
        backgroundSize: `${String(COLUMNS * 100)}% ${String(ROWS * 100)}%`,
        backgroundPosition: `${String((CENTER.column / (COLUMNS - 1)) * 100)}% ${String((CENTER.row / (ROWS - 1)) * 100)}%`,
      }}
    />
  );
}
