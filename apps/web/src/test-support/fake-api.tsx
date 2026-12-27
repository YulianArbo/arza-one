import { render, type RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

import { ApiProvider } from '../lib/api/api-provider';

// Apoyo de las pruebas de pantallas: una API simulada que registra lo que la web le envía.

const API_URL = 'http://api.test';

export interface SentRequest {
  readonly method: string;
  readonly path: string;
  /** Parámetros de la dirección, por ejemplo «?q=luis&limit=25». */
  readonly search: string;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}

/** Respuesta simulada; recibe la petición por si depende de sus parámetros. */
type Handler = (request: SentRequest) => Response;

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

export function noContent(): Response {
  return new Response(null, { status: 204 });
}

export function apiError(status: number, code: string, message: string): Response {
  return json({ error: { code, message, details: [], correlation_id: 'corr-1234' } }, status);
}

/** Subida con progreso (XMLHttpRequest): avisa el 50 % y responde lo que diga la API simulada. */
class FakeUpload extends EventTarget {
  readonly upload = new EventTarget();
  withCredentials = false;
  status = 0;
  responseText = '';
  private url = '';
  private readonly headers: Record<string, string> = {};

  open(_method: string, url: URL): void {
    this.url = url.href;
  }

  setRequestHeader(name: string, value: string): void {
    this.headers[name] = value;
  }

  getResponseHeader(): null {
    return null;
  }

  send(body: Blob): void {
    void this.respond(body);
  }

  private async respond(body: Blob): Promise<void> {
    this.upload.dispatchEvent(new ProgressEvent('progress', { loaded: 50, total: 100 }));
    try {
      const response = await fetch(new URL(this.url), {
        method: 'PUT',
        headers: this.headers,
        body,
      });
      this.status = response.status;
      this.responseText = await response.text();
      this.dispatchEvent(new Event('load'));
    } catch {
      this.dispatchEvent(new Event('error'));
    }
  }
}

/** Simula la API por «MÉTODO /ruta». Lo no previsto falla como si no hubiera conexión. */
export function mockApi(routes: Record<string, Handler>): SentRequest[] {
  const sent: SentRequest[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: URL, init: RequestInit) => {
      const method = init.method ?? 'GET';
      const body = typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
      const request: SentRequest = {
        method,
        path: url.pathname,
        search: url.search,
        headers: init.headers as Record<string, string>,
        body,
      };
      sent.push(request);
      const handler = routes[`${method} ${url.pathname}`];
      return handler
        ? Promise.resolve(handler(request))
        : Promise.reject(new TypeError('sin conexión'));
    }),
  );
  vi.stubGlobal('XMLHttpRequest', FakeUpload);
  return sent;
}

export function renderWithApi(ui: ReactNode): RenderResult {
  return render(<ApiProvider apiUrl={API_URL}>{ui}</ApiProvider>);
}

export const SESSION = {
  user: {
    id: '01999a00-0000-7000-8000-00000000a001',
    email: 'ana@demo-uno.test',
    display_name: 'Ana Pérez',
    kind: 'internal',
  },
  stage: 'complete',
  csrf_token: 'codigo-de-prueba',
  expires_at: '2026-10-10T03:00:00.000Z',
  terms_pending: false,
} as const;
