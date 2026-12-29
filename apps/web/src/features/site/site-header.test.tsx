import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../../lib/theme/theme-provider';
import { SiteHeaderBar } from './site-nav';

// Encabezado de la vitrina («Retícula viva», 12/2026): menú compacto, sección actual, apariencia y
// barra de cristal. jsdom no mide ni observa: los observadores se simulan aquí.

const route = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

type Watch = (entries: readonly { isIntersecting: boolean; target: Element }[]) => void;
const watchers: Watch[] = [];

class FakeIntersectionObserver {
  constructor(callback: Watch) {
    watchers.push(callback);
  }
  observe = vi.fn();
  disconnect = vi.fn();
}

function renderHeader(): void {
  render(
    <ThemeProvider initialTheme="system">
      <header>
        <SiteHeaderBar logo={<span>Logo</span>} />
      </header>
      <section id="plataforma">Plataforma</section>
      <section id="servicios">Servicios</section>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  route.pathname = '/';
  watchers.length = 0;
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  vi.stubGlobal('requestAnimationFrame', (paint: () => void) => {
    paint();
    return 1;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.className = '';
});

describe('menú principal de la vitrina', () => {
  it('tiene cuatro enlaces y las dos acciones, sin «Verificar documento»', () => {
    renderHeader();
    const nav = screen.getByRole('navigation', { name: 'Secciones del sitio' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Plataforma', 'Servicios', 'Publicaciones', 'Nosotros']);
    expect(screen.getByRole('link', { name: 'Ingresar a plataforma' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
    expect(screen.getByRole('link', { name: 'Solicitar cotización' })).toHaveAttribute(
      'href',
      '/#cotizar',
    );
    expect(screen.queryByRole('link', { name: /Verificar/u })).toBeNull();
  });
});

describe('sección actual', () => {
  it('marca la sección que se está leyendo con aria-current', () => {
    renderHeader();
    const target = document.getElementById('servicios');
    expect(target).not.toBeNull();
    act(() => {
      for (const watch of watchers)
        watch([{ isIntersecting: true, target: target ?? document.body }]);
    });
    const nav = screen.getByRole('navigation', { name: 'Secciones del sitio' });
    expect(within(nav).getByRole('link', { name: 'Servicios' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    expect(within(nav).getByRole('link', { name: 'Plataforma' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('fuera de la portada no marca secciones', () => {
    route.pathname = '/noticias';
    renderHeader();
    expect(watchers).toHaveLength(0);
    expect(screen.getAllByRole('link', { name: 'Servicios' })[0]).toHaveAttribute(
      'href',
      '/#servicios',
    );
  });
});

describe('menú compacto en celular', () => {
  it('se abre, se cierra al elegir un enlace y con Escape devuelve el foco', async () => {
    renderHeader();
    const trigger = screen.getByRole('button', { name: 'Menú' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    const menu = screen.getByRole('dialog', { name: 'Menú' });
    expect(within(menu).getByRole('group', { name: 'Apariencia' })).toBeVisible();
    await userEvent.click(within(menu).getByRole('link', { name: 'Publicaciones' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });
});

describe('apariencia', () => {
  it('usa el mismo selector de la plataforma: Claro, Oscuro y Según el sistema', async () => {
    renderHeader();
    const choices = within(screen.getByRole('group', { name: 'Apariencia' }));
    const root = document.documentElement;
    expect(choices.getByRole('button', { name: 'Según el sistema' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(choices.getByRole('button', { name: 'Oscuro' }));
    expect(root).toHaveClass('dark');
    await userEvent.click(choices.getByRole('button', { name: 'Claro' }));
    expect(root).toHaveClass('light');
    await userEvent.click(choices.getByRole('button', { name: 'Según el sistema' }));
    expect(root).not.toHaveClass('light');
    expect(root).not.toHaveClass('dark');
  });
});

describe('encabezado al bajar y en «Nosotros»', () => {
  it('en «Nosotros» marca su enlace como la página actual', () => {
    route.pathname = '/nosotros';
    renderHeader();
    const nav = screen.getByRole('navigation', { name: 'Secciones del sitio' });
    const link = within(nav).getByRole('link', { name: 'Nosotros' });
    expect(link).toHaveAttribute('href', '/nosotros');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('el encabezado se marca cuando la página ya bajó', () => {
    vi.stubGlobal('scrollY', 0);
    renderHeader();
    const header = screen.getByRole('banner');
    expect(header).toHaveAttribute('data-top', 'true');
    vi.stubGlobal('scrollY', 300);
    fireEvent.scroll(window);
    expect(header).toHaveAttribute('data-top', 'false');
  });
});
