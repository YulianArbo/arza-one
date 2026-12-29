'use client';

import { useEffect, useRef, useState, type JSX, type RefObject } from 'react';

// Todo el movimiento de la vitrina (12/2026) en un solo archivo. Es adorno: el contenido se pinta
// completo y solo este guion, si corre y la persona no pidió menos movimiento, aparta lo que está
// por debajo de la pantalla para que entre con el barrido de la portada (site.css, data-pre).

export function reducedMotion(): boolean {
  if (typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Cuándo entra cada clase: el texto antes de llegar; la foto y el cambio de plano, ya adentro. */
const ENTRANCES: Readonly<Record<string, IntersectionObserverInit>> = {
  title: { rootMargin: '0px 0px 18% 0px' },
  text: { rootMargin: '0px 0px 18% 0px' },
  rows: { rootMargin: '0px 0px 18% 0px' },
  photo: { threshold: 0.12 },
  plane: { rootMargin: '0px 0px -45% 0px' },
};

function watchEntrances(root: HTMLElement): () => void {
  const seen = new WeakSet<Element>();
  const observers = new Map(
    Object.entries(ENTRANCES).map(([kind, options]) => [
      kind,
      new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.removeAttribute('data-pre');
          observer.unobserve(entry.target);
        }
      }, options),
    ]),
  );
  const scan = (): void => {
    for (const element of root.querySelectorAll<HTMLElement>('[data-enter]')) {
      if (seen.has(element)) continue;
      seen.add(element);
      if (element.getBoundingClientRect().top < window.innerHeight) continue;
      element.setAttribute('data-pre', '');
      observers.get(element.dataset['enter'] ?? '')?.observe(element);
    }
  };
  scan();
  // Lo que llega después (publicaciones, otra página del sitio) también entra con el barrido.
  const added = new MutationObserver(scan);
  added.observe(root, { childList: true, subtree: true });
  return () => {
    added.disconnect();
    for (const observer of observers.values()) observer.disconnect();
    for (const element of root.querySelectorAll('[data-pre]')) element.removeAttribute('data-pre');
  };
}

const LOOK_REACH = 2;

/** YU mira hacia el cursor: hasta 2 px. */
function watchLook(root: HTMLElement): () => void {
  const look = (event: PointerEvent): void => {
    for (const yu of root.querySelectorAll<SVGElement>('.site-yu')) {
      const box = yu.getBoundingClientRect();
      const x = event.clientX - (box.left + box.width / 2);
      const y = event.clientY - (box.top + box.height / 2);
      const distance = Math.hypot(x, y) || 1;
      yu.style.setProperty('--look-x', `${String((x / distance) * LOOK_REACH)}px`);
      yu.style.setProperty('--look-y', `${String((y / distance) * LOOK_REACH)}px`);
    }
  };
  window.addEventListener('pointermove', look, { passive: true });
  return () => {
    window.removeEventListener('pointermove', look);
  };
}

/** Se pone una vez, al final de la vitrina. */
export function SiteMotion(): JSX.Element {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = mark.current?.parentElement;
    if (root === null || root === undefined || reducedMotion()) return undefined;
    const stops = [watchEntrances(root), watchLook(root)];
    return () => {
      for (const stop of stops) stop();
    };
  }, []);
  return <span ref={mark} hidden />;
}

/** Si el elemento está en la pantalla: lo que corre solo se detiene fuera de ella. */
export function useOnScreen(target: RefObject<Element | null>): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const element = target.current;
    if (element === null || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver((entries) => {
      setVisible(entries.at(-1)?.isIntersecting ?? true);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [target]);
  return visible;
}

interface RunningRow {
  readonly element: HTMLElement;
  readonly direction: 1 | -1;
  x: number;
}

const MAX_SKEW = 6;

/** Un cuadro de la banda: avanza, acelera con el desplazamiento y se inclina hasta 6°. */
function paintRow(row: RunningRow, speed: number, heading: number): void {
  const width = row.element.firstElementChild?.clientWidth ?? 0;
  if (width === 0) return;
  row.x += row.direction * heading * (0.45 + Math.min(speed, 14));
  if (row.x <= -width) row.x += width;
  if (row.x > 0) row.x -= width;
  const skew = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, speed * heading * -0.5));
  row.element.style.transform = `translateX(${row.x.toFixed(1)}px) skewX(${skew.toFixed(2)}deg)`;
}

/** Banda de palabras: sus filas corren en sentidos opuestos mientras `running`. */
export function useWordBand(band: RefObject<HTMLElement | null>, running: boolean): void {
  useEffect(() => {
    if (!running || band.current === null || reducedMotion()) return undefined;
    const rows = [...band.current.children].map((element, index): RunningRow => ({
      element: element as HTMLElement,
      direction: index % 2 === 0 ? -1 : 1,
      x: 0,
    }));
    let frame = 0;
    let last = window.scrollY;
    let speed = 0;
    let heading = 1;
    const tick = (): void => {
      const moved = window.scrollY - last;
      last = window.scrollY;
      if (moved !== 0) heading = moved < 0 ? -1 : 1;
      speed = speed * 0.9 + Math.abs(moved) * 0.12;
      for (const row of rows) paintRow(row, speed, heading);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [band, running]);
}
