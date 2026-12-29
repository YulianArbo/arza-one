import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { exampleDays } from './country-calendar';
import { COLOMBIA } from './country-data';
import { CountryRulesSection } from './country-rules';

// «Se ajusta a las reglas de cada país» (vitrina «Retícula viva», 12/2026). jsdom no mide: el ancho
// del recorrido se simula.

const scrolled = { page: vi.fn(), track: vi.fn() };

function screenOf(width: number, reduced = false): void {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', 900);
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', scrolled.page);
  Element.prototype.scrollTo = scrolled.track;
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(2500);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1000);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  scrolled.page.mockReset();
  scrolled.track.mockReset();
});

function section(): HTMLElement {
  return screen.getByRole('region', { name: 'Se ajusta a las reglas de cada país.' });
}

it('el ejemplo de Colombia vence el 26 y salta fines de semana y el festivo del 11', () => {
  const days = exampleDays(COLOMBIA);
  expect(days).toHaveLength(31);
  const of = (kind: string) => days.filter((day) => day.kind === kind).map((day) => day.day);
  expect(of('filed')).toEqual([4]);
  expect(of('due')).toEqual([26]);
  expect(of('holiday')).toEqual([1, 11]);
  expect(of('counts')).toEqual([5, 6, 7, 8, 12, 13, 14, 15, 18, 19, 20, 21, 22, 25]);
});

describe('tarjetas de lado', () => {
  it('si caben en la pantalla, el bloque queda fijo y avanza al bajar', () => {
    screenOf(1440);
    render(<CountryRulesSection />);
    expect(section()).toHaveAttribute('data-pinned', 'true');
    expect(section().style.height).toBe('calc(1500px + 100vh)');
    vi.spyOn(section(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -1500, 1000, 100));
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByText('4 de 4')).toBeInTheDocument();
    // Con el teclado, la página trae la tarjeta que tiene el foco.
    fireEvent.focusIn(screen.getByRole('link', { name: 'Verificar un documento' }));
    expect(scrolled.page).toHaveBeenCalledWith({ top: 1000, behavior: 'smooth' });
  });

  it('en pantallas angostas es un carrusel con flechas', () => {
    screenOf(390);
    render(<CountryRulesSection />);
    expect(section()).toHaveAttribute('data-pinned', 'false');
    expect(screen.getByRole('button', { name: 'Regla anterior' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Regla siguiente' }));
    expect(scrolled.track).toHaveBeenCalledWith({ left: 500, behavior: 'smooth' });
  });

  it('con movimiento reducido tampoco se fija', () => {
    screenOf(1440, true);
    render(<CountryRulesSection />);
    expect(section()).toHaveAttribute('data-pinned', 'false');
  });
});
