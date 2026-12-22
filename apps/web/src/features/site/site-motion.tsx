'use client';

import { useEffect, useRef, type JSX } from 'react';

// Respuesta en 3D de la vitrina (12/2026): las tarjetas .site-tilt se inclinan hacia el cursor y
// cada clic en un botón o enlace suelta unos cubos pequeños. Es adorno: no cambia ninguna acción,
// no se anuncia y no corre si la persona pidió menos movimiento.

/** Inclinación máxima, en grados. */
const MAX_TILT = 7;
const BURST_COLORS = ['#005afe', '#7fb2ff', '#ffffff', '#ffb347'] as const;
const BURST_PIECES = 8;
const BURST_MS = 620;

function tilt(card: HTMLElement, event: PointerEvent): void {
  const box = card.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width - 0.5;
  const y = (event.clientY - box.top) / box.height - 0.5;
  // En las piezas muy anchas el mismo giro se nota más: se suaviza.
  const strength = MAX_TILT * Math.min(1, 420 / box.width);
  card.style.setProperty('--tilt-x', `${String(-y * 2 * strength)}deg`);
  card.style.setProperty('--tilt-y', `${String(x * 2 * strength)}deg`);
}

function release(card: HTMLElement | null): void {
  card?.style.removeProperty('--tilt-x');
  card?.style.removeProperty('--tilt-y');
}

function burst(layer: HTMLElement, x: number, y: number): void {
  for (let index = 0; index < BURST_PIECES; index += 1) {
    const piece = document.createElement('span');
    piece.className = 'site-burst';
    piece.style.left = `${String(x)}px`;
    piece.style.top = `${String(y)}px`;
    piece.style.backgroundColor = BURST_COLORS[index % BURST_COLORS.length] ?? BURST_COLORS[0];
    layer.append(piece);
    const angle = (index / BURST_PIECES) * Math.PI * 2;
    const reach = 26 + (index % 3) * 10;
    const end = `translate3d(${String(Math.cos(angle) * reach)}px, ${String(Math.sin(angle) * reach)}px, 0)`;
    const animation = piece.animate(
      [
        { transform: 'translate3d(0, 0, 0) rotate3d(1, 1, 0, 0deg) scale(1)', opacity: 1 },
        { transform: `${end} rotate3d(1, 1, 0, 300deg) scale(0.2)`, opacity: 0 },
      ],
      { duration: BURST_MS, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
    animation.onfinish = () => {
      piece.remove();
    };
  }
}

function listen(layer: HTMLElement): () => void {
  let current: HTMLElement | null = null;
  const move = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const card = event.target.closest<HTMLElement>('.site-tilt');
    if (card !== current) release(current);
    current = card;
    if (card !== null) tilt(card, event);
  };
  const press = (event: PointerEvent): void => {
    if (!(event.target instanceof Element) || event.button !== 0) return;
    if (event.target.closest('a, button, summary') === null) return;
    burst(layer, event.clientX, event.clientY);
  };
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerdown', press, { passive: true });
  return () => {
    release(current);
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerdown', press);
  };
}

export function SiteMotion(): JSX.Element {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (layer.current === null || typeof window.matchMedia !== 'function') return undefined;
    if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return undefined;
    return listen(layer.current);
  }, []);
  return (
    <div
      ref={layer}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    />
  );
}
