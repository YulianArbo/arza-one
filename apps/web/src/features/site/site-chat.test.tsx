import type { SiteAnswer } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { apiError, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { SiteChat } from './site-chat';

// Chat público del sitio (B49, E7): respuesta con y sin IA, sin resultados, con error, y las salidas
// a contacto y PQRSF. Datos ficticios.

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const RESULT = {
  id: '01900000-0000-7000-8000-000000000001',
  kind: 'faq',
  slug: 'horario',
  title: '¿Cuál es el horario?',
  summary: 'De lunes a viernes.',
} as const;
const PAGE = { ...RESULT, id: '01900000-0000-7000-8000-000000000002', kind: 'page' } as const;

function reply(overrides: Partial<SiteAnswer>): Response {
  return json({ text: null, rehearsal: false, results: [RESULT], ...overrides });
}

async function askIn(question: string) {
  renderWithApi(<SiteChat />);
  await userEvent.click(screen.getByRole('button', { name: 'Abrir el chat con YU' }));
  const chat = within(screen.getByRole('dialog'));
  await userEvent.type(chat.getByLabelText('Escriba su pregunta'), `${question}{Enter}`);
  return chat;
}

it('muestra lo publicado con su enlace y se cierra al abrirlo', async () => {
  const page = { ...PAGE, slug: 'nosotros', title: 'Nosotros', summary: '' };
  const sent = mockApi({ 'POST /v1/public/chat': () => reply({ results: [RESULT, page] }) });
  const chat = await askIn('¿Qué horario tienen?');
  const link = await chat.findByRole('link', { name: RESULT.title });
  expect(link).toHaveAttribute('href', '/preguntas-frecuentes/horario');
  expect(chat.getByRole('link', { name: 'Nosotros' })).toHaveAttribute('href', '/nosotros');
  expect(sent[0]?.body).toEqual({ question: '¿Qué horario tienen?' });
  expect(chat.queryByText(/inteligencia artificial/u)).toBeNull();
  await userEvent.click(link);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('avisa cuando la respuesta la redactó la IA', async () => {
  mockApi({ 'POST /v1/public/chat': () => reply({ text: 'Abrimos a las 8.', rehearsal: true }) });
  const chat = await askIn('¿Qué horario tienen?');
  expect(await chat.findByText('Abrimos a las 8.')).toBeVisible();
  expect(chat.getByText(/inteligencia artificial/u)).toBeVisible();
  expect(chat.getByText('Modo de ensayo')).toBeVisible();
});

it('sin respuesta ofrece contacto y PQRSF', async () => {
  mockApi({ 'POST /v1/public/chat': () => reply({ results: [] }) });
  const chat = await askIn('¿Venden barcos?');
  expect(await chat.findByText(/No encontré una respuesta publicada/u)).toBeVisible();
  const options = within(chat.getByRole('navigation', { name: 'Otras opciones' }));
  expect(options.getByRole('link', { name: 'Radicar una PQRSF' })).toHaveAttribute(
    'href',
    '/pqrsf',
  );
  expect(options.getByRole('link', { name: 'Consultar una PQRSF' })).toHaveAttribute(
    'href',
    '/pqrsf/consulta',
  );
});

it('con un error conserva la pregunta', async () => {
  mockApi({
    'POST /v1/public/chat': () => apiError(429, 'RATE_LIMITED', 'Espere un minuto.'),
  });
  const chat = await askIn('¿Qué horario tienen?');
  expect(await chat.findByText(/Espere un minuto/u)).toBeVisible();
  expect(chat.getByLabelText('Escriba su pregunta')).toHaveValue('¿Qué horario tienen?');
});

it('saluda, dice que son respuestas automáticas y pregunta con una sugerencia', async () => {
  const sent = mockApi({ 'POST /v1/public/chat': () => reply({}) });
  renderWithApi(<SiteChat />);
  await userEvent.click(screen.getByRole('button', { name: 'Abrir el chat con YU' }));
  const chat = within(screen.getByRole('dialog', { name: 'YU' }));
  expect(chat.getByText(/^Hola, soy YU/u)).toBeVisible();
  expect(chat.getByText(/Respuestas automáticas/u)).toBeVisible();
  await userEvent.click(chat.getByRole('button', { name: 'Firma electrónica' }));
  expect(await chat.findByRole('link', { name: RESULT.title })).toBeVisible();
  expect(sent[0]?.body).toEqual({ question: 'Firma electrónica' });
  expect(chat.queryByRole('list', { name: 'Preguntas sugeridas' })).toBeNull();
});
