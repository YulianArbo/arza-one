import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlatformShowcase } from './platform-showcase';
import { SHOWCASE_CHAPTERS } from './showcase-content';

type Watch = (entries: readonly { isIntersecting: boolean; target: Element }[]) => void;

afterEach(() => vi.unstubAllGlobals());

describe('plataforma ARZA ONE por capítulos en la vitrina', () => {
  it('cuenta cada área como un capítulo, con su título, su frase y su foto', () => {
    const { container } = render(<PlatformShowcase />);
    expect(container.querySelectorAll('ol > li')).toHaveLength(SHOWCASE_CHAPTERS.length);
    for (const chapter of SHOWCASE_CHAPTERS) {
      expect(screen.getByRole('heading', { level: 3, name: chapter.title })).toBeInTheDocument();
      expect(screen.getAllByText(chapter.phrase).length).toBeGreaterThan(0);
    }
  });

  it('arranca en el primero y al leer otro cambia el capítulo y el afiche', () => {
    let watch: Watch = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: Watch) {
          watch = callback;
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    const { container } = render(<PlatformShowcase />);
    const chapters = [...container.querySelectorAll('ol > li')];
    const posters = [...container.querySelectorAll('.site-stage > div')];
    expect(chapters[0]).toHaveAttribute('aria-current', 'step');
    act(() => {
      watch(chapters.slice(2, 3).map((target) => ({ isIntersecting: true, target })));
    });
    expect(chapters[2]).toHaveAttribute('aria-current', 'step');
    expect(chapters[0]).not.toHaveAttribute('aria-current');
    // El anterior queda debajo hasta que el nuevo lo cubre.
    expect(posters.map((poster) => poster.getAttribute('data-state'))).toEqual([
      'was',
      'off',
      'on',
      'off',
      'off',
    ]);
  });
});
