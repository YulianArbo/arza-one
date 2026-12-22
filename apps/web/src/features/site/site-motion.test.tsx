import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SiteMotion } from './site-motion';
import { Yu } from './yu';

// Movimiento de la vitrina (12/2026): inclinación, clic con cubos y la mirada de YU, y nada de eso
// cuando la persona pide menos movimiento.

function allowMotion(matches: boolean): void {
  vi.stubGlobal('matchMedia', () => ({ matches }));
}

const animation: { onfinish: (() => void) | null } = { onfinish: null };

beforeEach(() => {
  Element.prototype.animate = vi.fn(() => animation as unknown as Animation);
  vi.stubGlobal('requestAnimationFrame', (paint: FrameRequestCallback) => {
    paint(0);
    return 1;
  });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate');
  vi.unstubAllGlobals();
});

function renderScene(): { readonly card: HTMLElement; readonly pieces: () => number } {
  const { container } = render(
    <>
      <div className="site-tilt" data-testid="tarjeta">
        <button type="button">Cotizar</button>
      </div>
      <p>Texto</p>
      <SiteMotion />
    </>,
  );
  const card = screen.getByTestId('tarjeta');
  vi.spyOn(card, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100));
  return { card, pieces: () => container.querySelectorAll('.site-burst').length };
}

describe('movimiento de la vitrina', () => {
  it('la tarjeta se inclina hacia el cursor y vuelve al salir', () => {
    allowMotion(true);
    const { card } = renderScene();
    fireEvent.pointerMove(card, { pointerType: 'mouse', clientX: 200, clientY: 0 });
    expect(card.style.getPropertyValue('--tilt-y')).toBe('7deg');
    fireEvent.pointerMove(screen.getByText('Texto'), { pointerType: 'mouse' });
    expect(card.style.getPropertyValue('--tilt-y')).toBe('');
  });

  it('el clic suelta cubos solo en botones y enlaces, y se limpian al terminar', () => {
    allowMotion(true);
    const { pieces } = renderScene();
    fireEvent.pointerDown(screen.getByText('Texto'), { button: 0 });
    expect(pieces()).toBe(0);
    fireEvent.pointerDown(screen.getByRole('button'), { button: 0 });
    expect(pieces()).toBe(8);
    animation.onfinish?.();
    expect(pieces()).toBe(7);
  });

  it('con movimiento reducido no pasa nada', () => {
    allowMotion(false);
    const { card, pieces } = renderScene();
    fireEvent.pointerMove(card, { pointerType: 'mouse', clientX: 200 });
    fireEvent.pointerDown(screen.getByRole('button'), { button: 0 });
    expect(card.style.getPropertyValue('--tilt-y')).toBe('');
    expect(pieces()).toBe(0);
  });
});

describe('YU', () => {
  it('mira hacia el cursor', () => {
    allowMotion(true);
    const { container } = render(<Yu view="face" />);
    const face = container.querySelector<HTMLElement>('.site-yu');
    expect(face?.style.backgroundPosition).toBe('50% 50%');
    fireEvent.pointerMove(window, { clientX: 900, clientY: 900 });
    expect(face?.style.backgroundPosition).toBe('100% 100%');
  });

  it('con movimiento reducido mira al frente', () => {
    allowMotion(false);
    const { container } = render(<Yu view="face" />);
    fireEvent.pointerMove(window, { clientX: 900, clientY: 900 });
    expect(container.querySelector<HTMLElement>('.site-yu')?.style.backgroundPosition).toBe(
      '50% 50%',
    );
  });
});
