import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { MobileBar } from './mobile-bar';

afterEach(() => vi.unstubAllGlobals());

function scrollTo(y: number): void {
  act(() => {
    vi.stubGlobal('scrollY', y);
    window.dispatchEvent(new Event('scroll'));
  });
}

it('aparece al pasar la portada y se esconde en el formulario de cotización', () => {
  vi.stubGlobal('innerHeight', 800);
  render(
    <>
      <section id="cotizar" />
      <MobileBar />
    </>,
  );
  const bar = screen.getByRole('group', { name: 'Accesos rápidos' });
  expect(bar).toHaveAttribute('data-on', 'false');
  scrollTo(700);
  expect(bar).toHaveAttribute('data-on', 'true');
  const quote = document.getElementById('cotizar');
  if (quote !== null) quote.getBoundingClientRect = () => new DOMRect(0, 100, 390, 900);
  scrollTo(900);
  expect(bar).toHaveAttribute('data-on', 'false');
});
