'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

// Elementos flotantes que la persona acomoda donde prefiera (YU, 12/2026): con el cursor, con el
// dedo o con las flechas del teclado. La posición vive en la memoria de la página: no se guarda.

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Aire entre el elemento y el borde de la pantalla. */
const EDGE = 8;
/** Desde cuántos píxeles un clic pasa a ser un arrastre. */
const DRAG_THRESHOLD = 6;
const KEY_STEP = 32;

const KEY_MOVES: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: -KEY_STEP },
  ArrowDown: { x: 0, y: KEY_STEP },
};

function limit(value: number, max: number): number {
  return Math.max(EDGE, Math.min(value, Math.max(EDGE, max - EDGE)));
}

/** Deja el elemento siempre completo dentro de la pantalla. */
function insideScreen(element: HTMLElement, point: Point): Point {
  return {
    x: limit(point.x, window.innerWidth - element.offsetWidth),
    y: limit(point.y, window.innerHeight - element.offsetHeight),
  };
}

export interface Draggable {
  /** Posición elegida; null mientras no lo han movido. */
  readonly position: Point | null;
  readonly moveTo: (point: Point | null) => void;
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  /** Al soltar tras arrastrar, el clic que llega no cuenta. */
  readonly onClick: (event: MouseEvent<HTMLElement>) => void;
}

/** Sigue el cursor o el dedo desde que se presiona hasta que se suelta. */
function followPointer(
  start: ReactPointerEvent<HTMLElement>,
  element: HTMLElement,
  onMove: (point: Point) => void,
): void {
  const box = element.getBoundingClientRect();
  let dragging = false;
  const move = (event: PointerEvent): void => {
    const x = event.clientX - start.clientX;
    const y = event.clientY - start.clientY;
    dragging ||= Math.hypot(x, y) >= DRAG_THRESHOLD;
    if (dragging) onMove(insideScreen(element, { x: box.left + x, y: box.top + y }));
  };
  const stop = (): void => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
}

/** Si la ventana del navegador cambia de tamaño, el elemento no queda por fuera. */
function useStayInside(
  target: RefObject<HTMLElement | null>,
  setPosition: (update: (current: Point | null) => Point | null) => void,
): void {
  useEffect(() => {
    const keep = (): void => {
      const element = target.current;
      if (element === null) return;
      setPosition((current) => (current === null ? null : insideScreen(element, current)));
    };
    window.addEventListener('resize', keep);
    return () => {
      window.removeEventListener('resize', keep);
    };
  }, [target, setPosition]);
}

export function useDraggable(target: RefObject<HTMLElement | null>): Draggable {
  const [position, setPosition] = useState<Point | null>(null);
  const dragged = useRef(false);
  useStayInside(target, setPosition);
  const moveTo = useCallback(
    (point: Point | null): void => {
      const element = target.current;
      setPosition(point === null || element === null ? point : insideScreen(element, point));
    },
    [target],
  );
  return {
    position,
    moveTo,
    onPointerDown: (event) => {
      dragged.current = false;
      if (target.current === null || event.button !== 0) return;
      followPointer(event, target.current, (point) => {
        dragged.current = true;
        setPosition(point);
      });
    },
    onKeyDown: (event) => {
      const step = KEY_MOVES[event.key];
      if (step === undefined || target.current === null) return;
      event.preventDefault();
      const box = target.current.getBoundingClientRect();
      moveTo({ x: box.left + step.x, y: box.top + step.y });
    },
    onClick: (event) => {
      if (dragged.current) event.preventDefault();
      dragged.current = false;
    },
  };
}
