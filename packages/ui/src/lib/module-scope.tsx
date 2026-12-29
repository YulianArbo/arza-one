'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ComponentProps,
  type ComponentType,
  type JSX,
  type SVGProps,
} from 'react';

import { traceIcon } from './trace-icon.js';

// Módulo de la pantalla (estilo «Franja»). El contexto también llega a los diálogos, que se dibujan
// fuera del contenedor de la página. Sin ModuleScope, como en la vitrina, nada cambia.

export type ActionMotion =
  | 'draw'
  | 'plus'
  | 'fly'
  | 'down'
  | 'up'
  | 'go'
  | 'back'
  | 'spin'
  | 'wag'
  | 'blink'
  | 'drop'
  | 'look';

export type ActionTone = 'module' | 'approve' | 'reject';

/** Cómo se ve una acción según su texto. */
export interface ActionLook {
  readonly icon: ComponentType<SVGProps<SVGSVGElement>>;
  readonly motion: ActionMotion;
  readonly tone: ActionTone;
}

interface ModuleScopeValue {
  readonly module: string;
  readonly lookFor: (label: string) => ActionLook;
}

const ModuleContext = createContext<ModuleScopeValue | null>(null);

/** Módulo actual y catálogo de acciones; null fuera de la plataforma. */
export function useModuleScope(): ModuleScopeValue | null {
  return useContext(ModuleContext);
}

/** Lo que tarda el barrido al tocar: entra, se ve y termina solo. */
const SWEEP_MS = 620;
/** El movimiento de ícono más largo, con el dibujo de su último trazo. */
const ICON_MS = 850;

/** Pone una marca que los estilos leen y la quita al terminar, sin pintar de nuevo la pantalla. */
function mark(part: Element, name: string, duration: number): void {
  part.setAttribute(name, '');
  window.setTimeout(() => {
    part.removeAttribute(name);
  }, duration);
}

function movingPart(target: EventTarget | null): Element | null {
  return target instanceof Element
    ? target.closest('[data-module] :is([data-motion], .arza-button)')
    : null;
}

function playIcon(part: Element): void {
  if (part.hasAttribute('data-play')) return;
  traceIcon(part.querySelector(':scope > svg'));
  mark(part, 'data-play', ICON_MS);
}

/** El cursor entra a la pieza; moverse por dentro de ella no repite el movimiento. */
function onPointerOver(event: PointerEvent): void {
  const part = movingPart(event.target);
  if (part === null || event.pointerType !== 'mouse') return;
  if (movingPart(event.relatedTarget) !== part) playIcon(part);
}

/** Sin cursor no hay «señalar»: el barrido y el ícono corren al tocar, sin demorar la acción. */
function onPointerDown(event: PointerEvent): void {
  const part = movingPart(event.target);
  if (part === null || event.pointerType === 'mouse') return;
  playIcon(part);
  if (!part.hasAttribute('data-run')) mark(part, 'data-run', SWEEP_MS);
}

export type ModuleScopeProps = ComponentProps<'div'> & ModuleScopeValue;

/** Contenedor de la página: fija el color del módulo para todo lo que lleva dentro. */
export function ModuleScope({ module, lookFor, ...props }: ModuleScopeProps): JSX.Element {
  const nested = useModuleScope() !== null;
  useEffect(() => {
    // Un módulo dentro de otro comparte los avisos del cursor del primero.
    if (nested) return undefined;
    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [nested]);
  const value = useMemo(() => ({ module, lookFor }), [module, lookFor]);
  return (
    <ModuleContext value={value}>
      <div data-module={module} {...props} />
    </ModuleContext>
  );
}
