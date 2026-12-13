import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PlatformShowcase } from './platform-showcase';
import { SHOWCASE_TASKS } from './showcase-content';

describe('plataforma ARZA ONE por capítulos en la vitrina', () => {
  it('cuenta cada tarea como un capítulo con su título y su texto', () => {
    render(<PlatformShowcase />);
    const chapters = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(chapters).toHaveLength(SHOWCASE_TASKS.length);
    for (const task of SHOWCASE_TASKS) {
      expect(screen.getByRole('heading', { level: 3, name: task.title })).toBeInTheDocument();
    }
  });

  it('arranca en Documentos, marcado como el capítulo actual', () => {
    render(<PlatformShowcase />);
    const current = screen.getByRole('heading', {
      level: 3,
      name: 'La versión vigente, siempre a mano',
    });
    expect(current.closest('li')).toHaveAttribute('aria-current', 'step');
  });

  it('cada vista se presenta como datos de ejemplo', () => {
    render(<PlatformShowcase />);
    expect(
      screen.getAllByRole('figure', { name: 'Documentos: Listado maestro, con datos de ejemplo' })
        .length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('ofrece una presentación con el servicio SaaS ya elegido', () => {
    render(<PlatformShowcase />);
    expect(screen.getByRole('link', { name: 'Solicitar una presentación' })).toHaveAttribute(
      'href',
      '/?servicio=saas#cotizar',
    );
  });
});
