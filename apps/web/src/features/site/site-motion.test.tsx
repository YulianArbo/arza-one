import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SiteMotion } from './site-motion';
import { WordBand } from './word-band';
import { Yu } from './yu';

// Movimiento de la vitrina («Retícula viva», 12/2026): las entradas, la mirada de YU y la banda de
// palabras, y nada de eso cuando la persona pide menos movimiento.

type Watch = (entries: readonly object[], observer: { unobserve: () => void }) => void;
const watchers: Watch[] = [];
const frames: FrameRequestCallback[] = [];

function start(reduced: boolean): void {
  watchers.length = 0;
  frames.length = 0;
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: Watch) {
        watchers.push(callback);
      }
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal('requestAnimationFrame', (paint: FrameRequestCallback) => frames.push(paint));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  // Todo queda por debajo de la pantalla.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 5000, 200, 100),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderScene(): void {
  render(
    <div>
      <p data-enter="text">Texto</p>
      <Yu size={40} />
      <SiteMotion />
    </div>,
  );
}

describe('entradas al bajar', () => {
  it('lo que está más abajo espera y entra cuando se acerca', () => {
    start(false);
    renderScene();
    const text = screen.getByText('Texto');
    expect(text).toHaveAttribute('data-pre');
    act(() => {
      for (const watch of watchers)
        watch([{ isIntersecting: true, target: text }], { unobserve: vi.fn() });
    });
    expect(text).not.toHaveAttribute('data-pre');
  });

  it('con movimiento reducido nada se aparta ni YU sigue el cursor', () => {
    start(true);
    renderScene();
    fireEvent.pointerMove(window, { clientX: 900, clientY: 5050 });
    expect(screen.getByText('Texto')).not.toHaveAttribute('data-pre');
    const yu = document.querySelector<SVGElement>('.site-yu');
    expect(yu?.style.getPropertyValue('--look-x')).toBe('');
  });
});

it('YU mira hacia el cursor, máximo 2 px', () => {
  start(false);
  renderScene();
  fireEvent.pointerMove(window, { clientX: 900, clientY: 5050 });
  const yu = document.querySelector<SVGElement>('.site-yu');
  expect(yu?.style.getPropertyValue('--look-x')).toBe('2px');
});

describe('banda de palabras', () => {
  function rows(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>('.site-words-row')];
  }

  it('sus filas corren en sentidos opuestos y se inclinan sin pasar de 6°', () => {
    start(false);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    render(<WordBand />);
    window.scrollY = 4000;
    act(() => frames.at(-1)?.(0));
    const [first, second] = rows().map((row) => row.style.transform);
    expect(first).toMatch(/^translateX\(-14\.\dpx\) skewX\(-6deg\)$/u);
    expect(second).toMatch(/^translateX\(-985\.\dpx\)/u);
    window.scrollY = 0;
  });

  it('se detiene con su botón y no corre con movimiento reducido', () => {
    start(false);
    render(<WordBand />);
    fireEvent.click(screen.getByRole('button', { name: 'Detener la banda de palabras' }));
    expect(cancelAnimationFrame).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Mover la banda de palabras' })).toBeVisible();
    start(true);
    render(<WordBand />);
    expect(frames).toHaveLength(0);
  });
});
