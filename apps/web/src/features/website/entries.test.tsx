import type { PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, mockApi, noContent, SESSION, type SentRequest } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { permissionsOf } from '../../test-support/party-fixtures';
import { openDialog, sentTo, show } from '../sst/sst-test-support';
import { EntriesPanel } from './entries-panel';
import { entryRequest, entryValues, slugOf } from './entry-values';

// Sitio web › Proyectos y Noticias (B49, E6): redactar, revisar, publicar y retirar según el permiso
// y el estado. Datos ficticios.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/sitio-web/noticias',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const ID = (n: number): string => `01900000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const PATH = `/v1/site/entries/${ID(1)}`;
const EDITOR: readonly PermissionCode[] = ['web.entry.read', 'web.entry.manage'];
const REVIEWER: readonly PermissionCode[] = ['web.entry.read', 'web.entry.publish'];

function entry(overrides: object = {}) {
  return {
    id: ID(1),
    kind: 'news',
    slug: 'feria-ficticia',
    title: 'Feria ficticia',
    summary: 'Estaremos en una feria de ejemplo.',
    body: 'Texto de la noticia de ejemplo.',
    category: 'event',
    sort_order: 100,
    image_file_id: null,
    image_alt: null,
    client: null,
    client_authorized_on: null,
    client_authorization_file_id: null,
    status: 'draft',
    drafted_by: { id: ID(8), name: 'Persona de prueba' },
    approved_by: null,
    published_at: null,
    version: 2,
    ...overrides,
  };
}

function serve(data: object[], codes: readonly PermissionCode[], routes = {}): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(codes)),
    'GET /v1/site/entries': () => json({ data }),
    'GET /v1/parties': () => json({ data: [], next_cursor: null }),
    ...routes,
  });
}

it('redacta una noticia; la dirección sale del título', async () => {
  const sent = serve([], EDITOR, { 'POST /v1/site/entries': () => json({ id: ID(1) }, 201) });
  show(<EntriesPanel kind="news" />);
  expect(await screen.findByText('Todavía no hay noticias')).toBeVisible();
  const dialog = await openDialog('Nueva noticia');
  const form = within(dialog);
  await userEvent.click(form.getByRole('button', { name: 'Guardar borrador' }));
  expect(sentTo(sent, '/entries')).toBeUndefined();
  await userEvent.type(form.getByLabelText('Título'), 'Nueva sede en Bogotá');
  await userEvent.type(form.getByLabelText('Resumen'), 'Abrimos una sede ficticia.');
  await userEvent.type(form.getByLabelText('Texto'), 'La sede de ejemplo abre pronto.');
  await userEvent.selectOptions(form.getByLabelText('Clase de noticia'), 'offer');
  await userEvent.click(form.getByRole('button', { name: 'Guardar borrador' }));
  expect(await screen.findByText('Los cambios quedaron guardados.')).toBeVisible();
  expect(sentTo(sent, '/entries')?.body).toMatchObject({
    kind: 'news',
    slug: 'nueva-sede-en-bogota',
    category: 'offer',
    client_party_id: null,
  });
});

it('quien redacta ve la vista previa y envía a revisión, pero no aprueba', async () => {
  const sent = serve([entry()], EDITOR, { [`POST ${PATH}/actions/edit`]: noContent });
  show(<EntriesPanel kind="news" />);
  await openRow('Feria ficticia');
  const preview = await openDialog('Vista previa de Feria ficticia');
  expect(within(preview).getByText('Texto de la noticia de ejemplo.')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('button', { name: 'Aprobar' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /^Enviar a revisión/u }));
  await userEvent.click(await screen.findByRole('button', { name: 'Sí, enviar a revisión' }));
  expect(await screen.findByText('Los cambios quedaron guardados.')).toBeVisible();
  expect(sentTo(sent, '/edit')?.body).toEqual({ step: 'submit' });
});

it('quien aprueba programa la publicación en hora de Colombia', async () => {
  const approved = entry({ status: 'approved', approved_by: { id: ID(9), name: 'Otra persona' } });
  const sent = serve([approved], REVIEWER, { [`POST ${PATH}/actions/publish`]: noContent });
  show(<EntriesPanel kind="news" />);
  await openRow('Feria ficticia');
  const form = within(await openDialog('Publicar Feria ficticia'));
  await userEvent.type(form.getByLabelText(/^Publicar desde/u), '2026-12-24T08:00');
  await userEvent.click(form.getByRole('button', { name: 'Publicar' }));
  expect(await screen.findByText('Los cambios quedaron guardados.')).toBeVisible();
  expect(sentTo(sent, '/publish')?.body).toEqual({ publish_at: '2026-12-24T13:00:00.000Z' });
  expect(screen.queryByRole('button', { name: 'Nueva noticia' })).toBeNull();
});

it('un proyecto de un cliente muestra su autorización; lo publicado se retira', async () => {
  const project = entry({
    kind: 'project',
    category: null,
    status: 'published',
    published_at: '2026-11-20T15:00:00.000Z',
    client: { id: ID(5), name: 'Cliente ficticio' },
    client_authorized_on: '2026-11-01',
    client_authorization_file_id: ID(6),
  });
  const sent = serve([project], REVIEWER, {
    [`POST ${PATH}/authorization/download-link`]: () =>
      json({ url: 'http://api.test/descarga', expires_at: '2026-12-02T15:00:00.000Z' }, 201),
    'GET /descarga': () => new Response('contenido'),
  });
  const createObjectURL = vi.fn(() => 'blob:autorizacion');
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
  show(<EntriesPanel kind="project" />);
  await openRow('Feria ficticia');
  expect(await screen.findByText('Cliente ficticio')).toBeVisible();
  expect(screen.getByRole('button', { name: /^Retirar/u })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'Ver autorización' }));
  await vi.waitFor(() => {
    expect(createObjectURL).toHaveBeenCalledOnce();
  });
  expect(sentTo(sent, '/download-link')).toBeDefined();
});

it('al editar un proyecto conserva su cliente y pide la fecha de su autorización', async () => {
  const project = entry({
    kind: 'project',
    category: null,
    client: { id: ID(5), name: 'Cliente ficticio' },
    client_authorized_on: '2026-11-01',
    client_authorization_file_id: ID(6),
  });
  const sent = serve([project], EDITOR, { [`PATCH ${PATH}`]: noContent });
  show(<EntriesPanel kind="project" />);
  await openRow('Feria ficticia');
  const form = within(await openDialog('Editar Feria ficticia'));
  expect(form.getByLabelText(/^Empresa cliente/u)).toHaveValue(ID(5));
  expect(form.getByLabelText('Fecha de la autorización')).toHaveValue('2026-11-01');
  await userEvent.click(form.getByRole('button', { name: 'Guardar borrador' }));
  expect(await screen.findByText('Los cambios quedaron guardados.')).toBeVisible();
  expect(sentTo(sent, ID(1))?.body).toMatchObject({
    client_party_id: ID(5),
    client_authorization_file_id: ID(6),
  });
});

it('arma la dirección sin tildes y quita la descripción de una imagen que ya no está', () => {
  expect(slugOf('  ¡Feria Año 2026: innovación! ')).toBe('feria-ano-2026-innovacion');
  const values = {
    ...entryValues(null),
    title: 'Proyecto propio',
    summary: 'Resumen de ejemplo.',
    body: 'Texto de ejemplo del proyecto.',
    image_alt: 'Quedó escrita',
    client_authorized_on: '2026-11-01',
  };
  expect(entryRequest('project', values).body).toMatchObject({
    category: null,
    image_alt: null,
    client_authorized_on: null,
  });
  const image = { ...values, image_alt: '', image_file_id: ID(3) };
  expect(Object.keys(entryRequest('project', image).problems)).toEqual(['image_alt']);
});

it('una pregunta frecuente no lleva clase, imagen ni cliente', async () => {
  const sent = serve([], EDITOR, { 'POST /v1/site/entries': () => json({ id: ID(1) }, 201) });
  show(<EntriesPanel kind="faq" />);
  const form = within(await openDialog('Nueva pregunta'));
  expect(form.queryByLabelText('Clase de noticia')).toBeNull();
  expect(form.queryByLabelText('Elegir la imagen principal')).toBeNull();
  await userEvent.type(form.getByLabelText('Título'), '¿Cuál es el horario?');
  await userEvent.type(form.getByLabelText('Resumen'), 'De lunes a viernes.');
  await userEvent.type(form.getByLabelText('Texto'), 'Atendemos de lunes a viernes.');
  await userEvent.click(form.getByRole('button', { name: 'Guardar borrador' }));
  expect(await screen.findByText('Los cambios quedaron guardados.')).toBeVisible();
  expect(sentTo(sent, '/entries')?.body).toMatchObject({
    kind: 'faq',
    slug: 'cual-es-el-horario',
    category: null,
  });
});
