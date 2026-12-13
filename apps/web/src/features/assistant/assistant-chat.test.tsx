import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { apiError, json } from '../../test-support/fake-api';
import { sentTo, show } from '../sst/sst-test-support';
import { AssistantChat } from './assistant-chat';
import { answer, serve, status } from './assistant-fixtures';
import { AI_NOTICE, ASSISTANT_PATHS } from './labels';

// Asistente flotante (B49, E7): preguntar desde cualquier pantalla, conservar la conversación al
// cerrar la ventana, los errores y cuándo no aparece. Datos ficticios.

const place = vi.hoisted(() => ({ path: '/app' }));
vi.mock('next/navigation', () => ({
  usePathname: () => place.path,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  place.path = '/app';
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const QUESTION = '¿Cómo se pide un cambio?';
const READY = { 'GET /v1/ai/status': () => json(status()) };

async function openChat() {
  await userEvent.click(await screen.findByRole('button', { name: 'Abrir el asistente' }));
  return within(await screen.findByRole('dialog', { name: 'Asistente' }));
}

it('responde al pulsar Intro y conserva la conversación al cerrar y abrir', async () => {
  const sent = serve({ ...READY, 'POST /v1/ai/search': () => json(answer()) }, ['ai.assist.use']);
  show(<AssistantChat />);
  const chat = await openChat();
  await userEvent.type(chat.getByLabelText('Escriba su pregunta'), `${QUESTION}{Enter}`);
  expect(await chat.findByRole('link', { name: /PR-SGC-001/u })).toBeVisible();
  expect(sentTo(sent, '/v1/ai/search')?.body).toEqual({ question: QUESTION });
  expect(chat.getByLabelText('Escriba su pregunta')).toHaveValue('');
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  const again = await openChat();
  expect(again.getByText(QUESTION)).toBeVisible();
  await userEvent.click(again.getByRole('button', { name: 'Borrar la conversación' }));
  expect(again.queryByText(QUESTION)).toBeNull();
});

it('con un error conserva la pregunta; una muy corta no se envía', async () => {
  const limit = () => apiError(429, 'AI_DAILY_LIMIT', 'Ya usó el asistente 50 veces hoy.');
  const sent = serve({ ...READY, 'POST /v1/ai/search': limit }, ['ai.assist.use']);
  show(<AssistantChat />);
  const chat = await openChat();
  const field = chat.getByLabelText('Escriba su pregunta');
  await userEvent.type(field, 'hola{Enter}');
  expect(await chat.findByText('Escriba una pregunta de al menos cinco letras.')).toBeVisible();
  expect(sentTo(sent, '/v1/ai/search')).toBeUndefined();
  await userEvent.clear(field);
  await userEvent.type(field, 'Primera{Shift>}{Enter}{/Shift}línea');
  await userEvent.click(chat.getByRole('button', { name: 'Enviar' }));
  expect(await chat.findByText(/Ya usó el asistente 50 veces hoy/u)).toBeVisible();
  expect(field).toHaveValue('Primera\nlínea');
});

const OFF = { 'GET /v1/ai/status': () => json(status({ enabled_use_cases: ['doc_summary'] })) };

it.each([
  { reason: 'en la página del asistente', path: ASSISTANT_PATHS.home, routes: READY },
  { reason: 'sin el uso activo', path: '/app', routes: OFF },
])('no aparece $reason', async ({ path, routes }) => {
  place.path = path;
  const sent = serve(routes, ['ai.assist.use']);
  show(<AssistantChat />);
  await waitFor(() => {
    expect(sent.some((request) => request.path === '/v1/ai/status')).toBe(true);
  });
  expect(screen.queryByRole('button', { name: 'Abrir el asistente' })).toBeNull();
});

it('sin permiso no aparece ni pide el estado', async () => {
  const sent = serve(READY, ['service.ticket.read']);
  show(<AssistantChat />);
  await waitFor(() => {
    expect(sent.some((request) => request.path === '/v1/me/permissions')).toBe(true);
  });
  expect(sent.some((request) => request.path === '/v1/ai/status')).toBe(false);
});

it('avisa que responde una inteligencia artificial antes de la primera pregunta', async () => {
  serve(READY, ['ai.assist.use']);
  show(<AssistantChat />);
  const chat = await openChat();
  expect(chat.getByText(new RegExp(AI_NOTICE, 'u'))).toBeVisible();
});
