import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { PlatformShowcase } from './platform-showcase';

describe('explorador de ARZA ONE en la vitrina', () => {
  it('arranca en Documentos y cambia de tarea con un toque', async () => {
    render(<PlatformShowcase />);
    const documents = screen.getByRole('tab', { name: 'Documentos' });
    expect(documents).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Documentos' })).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'La versión vigente, siempre a mano' }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('tab', { name: 'Auditoría' }));
    expect(screen.getByRole('tab', { name: 'Auditoría' })).toHaveAttribute('aria-selected', 'true');
    expect(documents).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('heading', { name: 'Trazabilidad verificable' })).toBeVisible();
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
  });

  it('se recorre con las flechas, Inicio y Fin, y solo la pestaña activa entra con Tab', async () => {
    render(<PlatformShowcase />);
    await userEvent.tab();
    expect(screen.getByRole('tab', { name: 'Documentos' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Proyectos' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Proyectos' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Auditoría' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Documentos' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{Home}');
    expect(screen.getByRole('tab', { name: 'Documentos' })).toHaveFocus();
    const tabbable = screen.getAllByRole('tab').filter((tab) => tab.tabIndex === 0);
    expect(tabbable).toHaveLength(1);
  });

  it('ofrece una presentación con el servicio SaaS ya elegido', () => {
    render(<PlatformShowcase />);
    expect(screen.getByRole('link', { name: 'Solicitar una presentación' })).toHaveAttribute(
      'href',
      '/?servicio=saas#cotizar',
    );
  });
});
