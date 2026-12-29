import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { apiError, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { EntryArticle } from './entry-article';
import { EntriesPage, PublicationsSection } from './entry-list';
import { loadPublishedEntry } from './published-entry';
import { siteMapEntries } from './site-map';

// Proyectos y noticias en el sitio público (B49, E6): la lista, la página de cada uno, el mapa del
// sitio y lo que no está publicado. Datos ficticios.

const API = 'http://127.0.0.1:4999';

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  Object.assign(URL, { createObjectURL: () => 'blob:imagen', revokeObjectURL: vi.fn() });
});
afterEach(() => vi.unstubAllGlobals());

const NEWS = {
  id: '01900000-0000-7000-8000-000000000001',
  kind: 'news',
  slug: 'feria-ficticia',
  title: 'Feria ficticia',
  summary: 'Estaremos en una feria de ejemplo.',
  category: 'event',
  image_alt: 'Un salón vacío',
  published_at: '2026-11-22T15:00:00.000Z',
} as const;

const PROJECT = {
  ...NEWS,
  id: '01900000-0000-7000-8000-000000000003',
  kind: 'project',
  slug: 'proyecto-ficticio',
  title: 'Proyecto ficticio',
  category: null,
  image_alt: null,
  published_at: '2026-11-25T15:00:00.000Z',
} as const;

/** La API responde según la clase que se pide. */
function byKind(news: readonly object[], projects: readonly object[]) {
  return ({ search }: { readonly search: string }) =>
    json({ data: search.includes('kind=news') ? news : projects });
}

it('la portada pide lo más reciente y enlaza a todas', async () => {
  const sent = mockApi({
    'GET /v1/public/entries': byKind([NEWS], []),
    [`GET /v1/public/entries/${NEWS.id}/image`]: () => new Response('imagen'),
  });
  renderWithApi(<PublicationsSection />);
  const link = await screen.findByRole('link', { name: 'Feria ficticia' });
  expect(link).toHaveAttribute('href', '/noticias/feria-ficticia');
  expect(await screen.findByRole('img', { name: 'Un salón vacío' })).toBeVisible();
  expect(screen.getByText(/22\/11\/2026/u)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Ver todas las noticias' })).toHaveAttribute(
    'href',
    '/noticias',
  );
  expect(sent.map((request) => request.search)).toEqual(
    expect.arrayContaining(['?kind=news&limit=3', '?kind=project&limit=3']),
  );
});

it('une noticias y proyectos por fecha, la más reciente primero y tres como máximo', async () => {
  const more = {
    ...NEWS,
    id: NEWS.id.replace(/1$/u, '2'),
    slug: 'otra',
    title: 'Otra noticia',
    published_at: '2026-11-20T15:00:00.000Z',
  };
  const old = { ...more, id: NEWS.id.replace(/1$/u, '4'), title: 'La más vieja' };
  mockApi({
    'GET /v1/public/entries': byKind(
      [
        { ...NEWS, image_alt: null },
        { ...more, image_alt: null },
      ],
      [PROJECT, { ...old, kind: 'project', published_at: '2026-01-01T15:00:00.000Z' }],
    ),
  });
  renderWithApi(<PublicationsSection />);
  expect(await screen.findByRole('link', { name: 'Otra noticia' })).toBeVisible();
  expect(screen.getAllByRole('heading', { level: 3 }).map((title) => title.textContent)).toEqual([
    'Proyecto ficticio',
    'Feria ficticia',
    'Otra noticia',
  ]);
  expect(screen.getByRole('link', { name: 'Proyecto ficticio' })).toHaveAttribute(
    'href',
    '/proyectos/proyecto-ficticio',
  );
});

it('sin contenido lo dice; si la API falla, también', async () => {
  mockApi({ 'GET /v1/public/entries': () => json({ data: [] }) });
  const first = renderWithApi(<PublicationsSection />);
  expect(await screen.findByText('Todavía no hay publicaciones.')).toBeVisible();
  first.unmount();
  const page = renderWithApi(
    <EntriesPage kind="news" title="Noticias" description="De ejemplo." />,
  );
  expect(await screen.findByText(/Todavía no hay noticias publicadas/u)).toBeVisible();
  page.unmount();
  mockApi({ 'GET /v1/public/entries': () => apiError(500, 'INTERNAL_ERROR', 'Error.') });
  const failed = renderWithApi(<PublicationsSection />);
  expect(await screen.findByText('No pudimos mostrar las publicaciones.')).toBeVisible();
  failed.unmount();
  renderWithApi(<EntriesPage kind="project" title="Proyectos" description="De ejemplo." />);
  expect(await screen.findByText(/No pudimos mostrar este contenido/u)).toBeVisible();
});

it('la página de una noticia muestra su clase, su fecha y su texto', () => {
  renderWithApi(
    <EntryArticle entry={{ ...NEWS, body: '## Programa\n\nUn texto.' }} imagePath={null} />,
  );
  expect(screen.getByRole('heading', { level: 1, name: 'Feria ficticia' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Programa' })).toBeVisible();
  expect(screen.getByText('Evento')).toBeVisible();
});

it('lo que la API no entrega no existe, y una dirección inválida ni se consulta', async () => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(json({}, 404)));
  const load = (slug: string) => loadPublishedEntry(API, { kind: 'news', slug }, fetcher);
  expect(await load('retirada')).toBeNull();
  fetcher.mockRejectedValueOnce(new TypeError('fetch failed'));
  expect(await load('feria-ficticia')).toBeNull();
  fetcher.mockResolvedValueOnce(json({ ...NEWS, body: 'Texto.' }));
  expect((await load('feria-ficticia'))?.title).toBe('Feria ficticia');
  fetcher.mockClear();
  expect(await load('../secreto')).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it('el mapa del sitio incluye solo lo publicado', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ data: [] }))
    .mockResolvedValueOnce(json({ data: [NEWS] }))
    .mockResolvedValueOnce(json({ data: [] }))
    .mockResolvedValueOnce(json({ data: [{ slug: 'nosotros', title: 'Nosotros' }] }));
  const urls = (await siteMapEntries('https://sitio.test', API, fetcher)).map((item) => item.url);
  expect(urls.slice(0, 6)).toEqual([
    'https://sitio.test/',
    'https://sitio.test/proyectos',
    'https://sitio.test/noticias',
    'https://sitio.test/preguntas-frecuentes',
    'https://sitio.test/pqrsf',
    'https://sitio.test/derechos-del-titular',
  ]);
  expect(urls).toContain('https://sitio.test/legal/privacidad');
  expect(urls).toContain('https://sitio.test/nosotros');
  expect(urls).toContain('https://sitio.test/contacto');
  expect(urls.at(-1)).toBe('https://sitio.test/noticias/feria-ficticia');
});
