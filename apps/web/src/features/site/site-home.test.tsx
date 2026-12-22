import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../../lib/theme/theme-provider';
import { json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { ColombiaSection } from './colombia-section';
import { IslandsSection } from './islands-section';
import { PlatformShowcase } from './platform-showcase';
import { PromoSection } from './promo-section';
import { ServicesSection } from './services-section';
import { SiteFooter, SiteHeader } from './site-chrome';
import { Hero } from './site-sections';
import { AboutTeaser, DemoBanner, FilmSection } from './story-sections';

// Portada, servicios, encabezado y pie de la vitrina (ajuste de la vitrina, 12/2026).

vi.mock('next/navigation', () => ({ usePathname: () => '/legal/cookies' }));

describe('portada de la vitrina', () => {
  it('presenta ARZA ONE con sus dos acciones, la vista de la plataforma y los atajos', () => {
    renderWithApi(<Hero />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Su empresa, conectada de la A a la Z.',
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
    expect(within(shortcuts).getAllByRole('link')).toHaveLength(9);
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

describe('contenido de la vitrina', () => {
  it('la banda de accesos se puede detener y volver a mover', async () => {
    renderWithApi(<Hero />);
    const band = screen.getByRole('navigation', { name: 'Atajos' });
    await userEvent.click(screen.getByRole('button', { name: 'Detener la banda de accesos' }));
    expect(band).toHaveAttribute('data-paused', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Mover la banda de accesos' }));
    expect(band).toHaveAttribute('data-paused', 'false');
  });

  it('es comercial: no promociona la gestión interna de SST', () => {
    const { container } = renderWithApi(
      <>
        <Hero />
        <PlatformShowcase />
        <PromoSection />
        <ColombiaSection />
      </>,
    );
    expect(container).not.toHaveTextContent(/\bSST\b|Seguridad y salud en el trabajo/u);
  });

  it('las piezas se deslizan con los botones y cada una lleva a su destino', async () => {
    renderWithApi(<PromoSection />);
    const list = screen.getByRole('list', { name: 'Piezas de ARZA ONE' });
    const scrollBy = vi.fn();
    list.scrollBy = scrollBy;
    await userEvent.click(screen.getByRole('button', { name: 'Piezas siguientes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Piezas anteriores' }));
    expect(scrollBy).toHaveBeenCalledTimes(2);
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(within(list).getByRole('link', { name: 'Leer las noticias' })).toHaveAttribute(
      'href',
      '/noticias',
    );
  });
});

describe('recorrido de la portada', () => {
  it('el recorrido presenta la plataforma, el video, la demostración y la empresa', () => {
    renderWithApi(
      <>
        <IslandsSection />
        <FilmSection />
        <ColombiaSection />
        <DemoBanner />
        <AboutTeaser />
      </>,
    );
    expect(screen.getByRole('heading', { name: /ARZA ONE los conecta/u })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hecha para trabajar en Colombia' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Agendar mi demostración' })).toHaveAttribute(
      'href',
      '/?servicio=saas#cotizar',
    );
    expect(screen.getByRole('link', { name: 'Conocer nuestra historia' })).toHaveAttribute(
      'href',
      '/nosotros',
    );
  });
});
