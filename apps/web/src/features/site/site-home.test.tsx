import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../../lib/theme/theme-provider';
import { json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { SiteFooter, SiteHeader } from './site-chrome';
import { Hero, ServicesSection } from './site-sections';

// Portada, servicios, encabezado y pie de la vitrina (ajuste de la vitrina, 12/2026).

vi.mock('next/navigation', () => ({ usePathname: () => '/legal/cookies' }));

describe('portada de la vitrina', () => {
  it('presenta ARZA ONE con sus dos acciones, la vista de la plataforma y los atajos', () => {
    renderWithApi(<Hero />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Gestione su operación en un solo lugar.',
    );
    expect(screen.getByRole('link', { name: 'Solicitar demostración' })).toHaveAttribute(
      'href',
      '/?servicio=saas#cotizar',
    );
    expect(screen.getByRole('link', { name: 'Cotizar un proyecto' })).toHaveAttribute(
      'href',
      '/#cotizar',
    );
    expect(screen.getByRole('figure', { name: 'ARZA ONE con datos de ejemplo' })).toBeVisible();
    const shortcuts = screen.getByRole('navigation', { name: 'Atajos' });
    expect(within(shortcuts).getAllByRole('link')).toHaveLength(4);
    expect(within(shortcuts).getByRole('link', { name: 'Verificar documento' })).toHaveAttribute(
      'href',
      '/verificar',
    );
  });

  it('cada servicio se cotiza con su servicio ya elegido', () => {
    renderWithApi(<ServicesSection />);
    expect(screen.getByRole('link', { name: /^Cotizar\s*Soporte posventa$/u })).toHaveAttribute(
      'href',
      '/?servicio=support#cotizar',
    );
  });
});

describe('encabezado y pie de la vitrina', () => {
  it('el pie tiene cinco grupos, sin redes sin perfil y con «Volver arriba»', async () => {
    mockApi({
      'GET /v1/public/pages': () =>
        json({ data: [{ slug: 'quienes-somos', title: 'Quiénes somos' }] }),
    });
    renderWithApi(<SiteFooter />);
    for (const group of ['Empresa', 'Producto', 'Atención', 'Legal y privacidad']) {
      expect(screen.getByRole('navigation', { name: group })).toBeVisible();
    }
    expect(screen.queryByRole('list', { name: 'Redes sociales' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Volver arriba' })).toHaveAttribute('href', '#inicio');
    expect(await screen.findByRole('link', { name: 'Quiénes somos' })).toBeVisible();
  });

  it('sin campaña aprobada no hay barra de campañas ni enlace «Campañas»', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    renderWithApi(
      <ThemeProvider initialTheme="system">
        <SiteHeader />
      </ThemeProvider>,
    );
    expect(screen.queryByText(/Campañas de ARZA TECH/u)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Campañas' })).toBeNull();
    expect(screen.getByRole('link', { name: 'ARZA ONE, inicio' })).toHaveAttribute('href', '/');
    vi.unstubAllGlobals();
  });
});
