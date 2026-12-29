import { act, fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiError, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { ThemeProvider } from '../../lib/theme/theme-provider';
import { AccessSection } from './access-section';
import { ClosingSection } from './closing-section';
import { CountryRulesSection } from './country-rules';
import { BOARD_CELLS, boardLines } from './flap-board';
import { HeroPosters } from './hero-posters';
import { PlatformShowcase } from './platform-showcase';
import { ServicesSection } from './services-section';
import { ShortcutBand } from './shortcut-band';
import { SiteFooter } from './site-chrome';

// Portada, cinta, servicios, ingreso y pie de la vitrina («Retícula viva», 12/2026).

vi.mock('next/navigation', () => ({ usePathname: () => '/legal/cookies' }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Pasa el tiempo de una parada del recorrido. */
function tick(): void {
  act(() => {
    vi.advanceTimersByTime(7600);
  });
}

function poster(): HTMLElement {
  const shown = document.querySelector<HTMLElement>('.site-slide[data-state="on"]');
  if (shown === null) throw new Error('No hay un afiche a la vista.');
  return shown;
}

describe('cartelera de la portada', () => {
  it('arranca con el primer afiche y sus dos acciones; los demás no reciben el foco', () => {
    renderWithApi(<HeroPosters />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('ARZA ONE');
    const first = within(poster());
    expect(first.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Cotice, contrate y firme sin imprimir una hoja.',
    );
    expect(first.getByRole('link', { name: 'Reservar demostración' })).toHaveAttribute(
      'href',
      '/?servicio=saas#cotizar',
    );
    expect(first.getByRole('link', { name: 'Ingresar a plataforma' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
    expect(document.querySelectorAll('.site-slide[inert]')).toHaveLength(3);
  });

  it('pasa con los botones, con el tiempo y deslizando el dedo, y se puede pausar', async () => {
    renderWithApi(<HeroPosters />);
    await userEvent.click(screen.getByRole('button', { name: 'Afiche siguiente' }));
    expect(poster()).toHaveTextContent('Un documento firmado que cualquiera puede comprobar.');
    // jsdom no tiene AnimationEvent: React escucha el nombre con prefijo.
    fireEvent(
      screen.getByTestId('tiempo-del-afiche'),
      new Event('webkitAnimationEnd', { bubbles: true }),
    );
    expect(poster()).toHaveTextContent('Su cliente ve el avance sin llamarle.');
    const section = screen.getByRole('region', { name: 'Afiches de ARZA ONE' });
    fireEvent.pointerDown(section, { pointerType: 'touch', clientX: 100 });
    fireEvent.pointerUp(section, { pointerType: 'touch', clientX: 300 });
    expect(poster()).toHaveTextContent('Un documento firmado');
    await userEvent.click(screen.getByRole('button', { name: /^Afiche 4/u }));
    await userEvent.click(screen.getByRole('button', { name: 'Afiche siguiente' }));
    expect(poster()).toHaveTextContent('Cotice, contrate y firme');
    await userEvent.click(screen.getByRole('button', { name: 'Afiche anterior' }));
    expect(poster()).toHaveTextContent('Plazos en días hábiles');
    await userEvent.click(screen.getByRole('button', { name: 'Pausar los afiches' }));
    expect(section).toHaveAttribute('data-paused', 'true');
  });
});

describe('recorrido de un minuto', () => {
  it('baja por las secciones y se detiene con Escape o con su botón', () => {
    vi.useFakeTimers();
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderWithApi(
      <>
        <HeroPosters />
        <section id="cinta" />
        <section id="plataforma" />
      </>,
    );
    const open = screen.getByRole('button', { name: 'Ver recorrido de 1 minuto' });
    fireEvent.click(open);
    expect(screen.getByRole('status')).toHaveTextContent('Anuncios y accesos');
    expect(screen.getByRole('button', { name: 'Detener' })).toHaveFocus();
    tick();
    expect(screen.getByRole('status')).toHaveTextContent('La plataforma');
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(open);
    fireEvent.click(screen.getByRole('button', { name: 'Detener' }));
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(open);
    for (let step = 0; step < 8; step += 1) tick();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

const ANNOUNCEMENT = {
  id: '01900000-0000-7000-8000-000000000071',
  title: 'El portal de clientes estrena avance por fases',
  body: 'Texto de prueba.',
  link_url: 'https://arza.example/aviso',
  has_image: false,
};

describe('cinta de anuncios y accesos', () => {
  it('parte los títulos largos en renglones que caben, sin cortar palabras', () => {
    const lines = boardLines(ANNOUNCEMENT.title);
    expect(lines.join(' ')).toBe(ANNOUNCEMENT.title.toUpperCase());
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(BOARD_CELLS);
    expect(boardLines('x'.repeat(40))).toEqual(['X'.repeat(BOARD_CELLS)]);
    expect(boardLines('  ')).toEqual([]);
  });

  it('muestra los comunicados para clientes, y cambia de renglón cada 4 s', async () => {
    const sent = mockApi({ 'GET /v1/public/announcements': () => json({ data: [ANNOUNCEMENT] }) });
    renderWithApi(<ShortcutBand />);
    const board = await screen.findByTestId('tablero');
    expect(board.textContent.trim()).toBe('EL PORTAL DE CLIENTES ESTRENA');
    expect(sent[0]?.search).toBe('?audience=clients');
    expect(screen.getByRole('link', { name: /Ver anuncio/u })).toHaveAttribute(
      'href',
      ANNOUNCEMENT.link_url,
    );
    expect(
      await screen.findByText(ANNOUNCEMENT.title, { selector: '[aria-live]' }),
    ).toBeInTheDocument();
    await vi.waitFor(
      () => {
        expect(screen.getByTestId('tablero').textContent.trim()).toBe('AVANCE POR FASES');
      },
      { timeout: 4900 },
    );
  }, 8000);
});

describe('accesos rápidos', () => {
  it('sin anuncios, o si no llegan, solo quedan los accesos; se detiene con su botón', async () => {
    mockApi({ 'GET /v1/public/announcements': () => apiError(500, 'INTERNAL_ERROR', 'Error.') });
    renderWithApi(<ShortcutBand />);
    expect(screen.queryByTestId('tablero')).toBeNull();
    const shortcuts = within(screen.getByRole('navigation', { name: 'Atajos' }));
    expect(shortcuts.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Solicitar cotización',
      'Verificar documento',
      'Ingresar a plataforma',
      'PQRSF',
      'Publicaciones',
      'Proyectos',
      'Nosotros',
    ]);
    const band = screen.getByRole('region', { name: 'Anuncios y accesos rápidos' });
    await userEvent.click(screen.getByRole('button', { name: 'Detener la cinta' }));
    expect(band).toHaveAttribute('data-paused', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Mover la cinta' }));
    expect(band).toHaveAttribute('data-paused', 'false');
  });
});

describe('contenido de la vitrina', () => {
  it('cada servicio se cotiza con su servicio ya elegido', () => {
    renderWithApi(<ServicesSection />);
    expect(screen.getByRole('link', { name: /Cotizar\s*Soporte posventa/u })).toHaveAttribute(
      'href',
      '/?servicio=support#cotizar',
    );
  });

  it('es comercial: no promociona la gestión interna de SST', () => {
    const { container } = renderWithApi(
      <>
        <HeroPosters />
        <PlatformShowcase />
        <CountryRulesSection />
        <ServicesSection />
      </>,
    );
    expect(container).not.toHaveTextContent(/\bSST\b|Seguridad y salud en el trabajo/u);
  });
});

describe('ingreso y cierre', () => {
  it('el ingreso muestra la dirección del espacio elegido y lleva al mismo acceso', async () => {
    renderWithApi(<AccessSection />);
    expect(screen.getByText('clientes.arzatech.co')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Portal empresarial' }));
    expect(screen.getByText('app.arzatech.co')).toBeVisible();
    expect(screen.queryByText('clientes.arzatech.co')).toBeNull();
    expect(screen.getByRole('link', { name: 'Ingresar a plataforma' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
  });

  it('el cierre invita a cotizar y su nombre en bucle se puede detener', async () => {
    const { container } = renderWithApi(<ClosingSection />);
    expect(screen.getByRole('link', { name: 'Solicitar cotización' })).toHaveAttribute(
      'href',
      '/#cotizar',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Detener el nombre ARZA ONE' }));
    expect(container.querySelector('.site-loop')).toHaveAttribute('data-paused', 'true');
  });
});

it('el pie tiene cinco grupos, sin redes sin perfil, con la hora de Bogotá y «Volver arriba»', async () => {
  mockApi({
    'GET /v1/public/pages': () =>
      json({ data: [{ slug: 'quienes-somos', title: 'Quiénes somos' }] }),
  });
  renderWithApi(
    <ThemeProvider initialTheme="system">
      <SiteFooter />
    </ThemeProvider>,
  );
  for (const group of ['Empresa', 'Producto', 'Atención', 'Legal y privacidad']) {
    expect(screen.getByRole('navigation', { name: group })).toBeVisible();
  }
  expect(screen.getByRole('link', { name: 'Contacto' })).toHaveAttribute('href', '/contacto');
  expect(screen.queryByRole('list', { name: 'Redes sociales' })).toBeNull();
  expect(screen.getByText(/^Bogotá, Colombia · \d/u)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Volver arriba' })).toHaveAttribute('href', '#inicio');
  expect(await screen.findByRole('link', { name: 'Quiénes somos' })).toBeVisible();
});
