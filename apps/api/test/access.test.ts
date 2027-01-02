import type { NestExpressApplication } from '@nestjs/platform-express';
import { errorResponseSchema, isPermissionCode } from '@arza/contracts';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { routeDeclarations, type RouteDeclaration } from './support/route-inventory.js';
import { SampleController } from './support/sample.controller.js';
import { createTestApp } from './support/test-app.js';

let app: NestExpressApplication | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

const DECLARATIONS = new Set([
  'public',
  'signing_in',
  'own_account',
  'permission',
  'record',
  'monitor',
]);

// B49 E6: solo la lista, el detalle y la imagen de publicaciones de la vitrina; E7: el chat, que
// responde con esas mismas publicaciones.
const PUBLIC_ENTRY_PATHS = new Set([
  '/v1/public/chat',
  '/v1/public/entries',
  '/v1/public/entries/:id/image',
  '/v1/public/entries/:kind/:slug',
]);

// Enlaces temporales de archivos (B14): la llave del enlace es la autorización.
// El enlace de la cotización (B23, decisión 8) y la página de firma (B25): la llave va en el
// cuerpo de la petición. La verificación pública (B25, numeral 19.3) no revela el contenido.
// PQRSF y encuesta (B29): radicar, consultar con radicado y correo, y la encuesta con su llave.
// Comunicados del acceso (B36A): solo los vigentes de la empresa del sitio, que son públicos.
// Sitio público (B41): páginas y textos publicados, el aviso de los formularios, contacto y
// cotización, la elección de cookies y la baja con la llave del correo en el cuerpo.
// Derechos del titular (B42): presentar la solicitud y consultarla con código y correo; el aviso
// de privacidad vigente de la empresa del sitio, que acompaña a esa solicitud y a la PQRSF (B11).
// Datos de la empresa del sitio (vitrina, 12/2026): solo lectura de los datos de contacto públicos.
// Ver un archivo (B54, ADR-031): la llave temporal del enlace, igual que en la descarga.
const OTHER_PUBLIC_PATHS =
  /^\/(health|version|v1\/auth\/(login|password\/\w+|invitation\/accept)|v1\/files\/(uploads|downloads|views)\/:token|v1\/public\/quotes\/(view|pdf|accept|reject)|v1\/public\/signatures\/(open|code|verify-code|document|sign|reject)|v1\/public\/hr\/certificates\/(open|document)|v1\/public\/verifications|v1\/public\/pqrsf(\/status)?|v1\/public\/surveys\/(view|answer)|v1\/public\/announcements(\/:id\/image)?|v1\/public\/pages(\/:slug)?|v1\/public\/legal\/(privacy-policy|:key)|v1\/public\/forms\/(notice|contact|quote)|v1\/public\/(cookie-consent|unsubscribe|profile)|v1\/public\/privacy-requests(\/status|\/notice)?)$/;

function publicPaths(routes: readonly RouteDeclaration[]): string[] {
  return routes.filter((route) => route.access === 'public').map((route) => route.path);
}

function isAuthorizedPublicPath(path: string): boolean {
  return PUBLIC_ENTRY_PATHS.has(path) || OTHER_PUBLIC_PATHS.test(path);
}

/** Rutas que no declaran cómo se accede a ellas. */
function undeclared(routes: readonly RouteDeclaration[]): string[] {
  return routes.filter((route) => !DECLARATIONS.has(String(route.access))).map((r) => r.route);
}

describe('permiso denegado: la API está cerrada por defecto', () => {
  it('una ruta que exige sesión responde 401 si no hay sesión', async () => {
    app = await createTestApp({ controllers: [SampleController] });
    const response = await request(app.getHttpServer()).get('/test/private');
    expect(response.status).toBe(401);
    expect(errorResponseSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
    expect(response.text).not.toContain('nunca debe llegar aquí');
  });

  it('una ruta que no declara su acceso también responde 401', async () => {
    app = await createTestApp({ controllers: [SampleController] });
    const response = await request(app.getHttpServer()).get('/test/undeclared');
    expect(response.status).toBe(401);
  });

  it('una ruta con permiso responde 401 si no hay sesión', async () => {
    app = await createTestApp({ controllers: [SampleController] });
    const response = await request(app.getHttpServer()).get('/test/users');
    expect(response.status).toBe(401);
  });

  it('detecta las rutas que no declaran su acceso', async () => {
    app = await createTestApp({ controllers: [SampleController] });
    expect(undeclared(routeDeclarations(app))).toEqual(['SampleController.undeclared']);
  });
});

// Criterio de aceptación de B10: cada punto de la API declara su permiso.
describe('todas las rutas reales de la API declaran su acceso', () => {
  let routes: RouteDeclaration[] = [];

  beforeAll(async () => {
    const real = await createTestApp();
    routes = routeDeclarations(real);
    await real.close();
  });

  afterAll(() => {
    routes = [];
  });

  it('ninguna ruta queda sin declarar', () => {
    expect(routes.length).toBeGreaterThan(30);
    expect(undeclared(routes)).toEqual([]);
  });

  it('las que exigen permiso nombran uno del catálogo del anexo G', () => {
    const withPermission = routes.filter((route) => route.access === 'permission');
    expect(withPermission.length).toBeGreaterThan(10);
    for (const route of withPermission) {
      expect(isPermissionCode(String(route.permission)), route.route).toBe(true);
    }
  });

  it('«mi propia cuenta» solo se usa en /v1/me y /v1/auth', () => {
    const own = routes.filter((route) => route.access === 'own_account');
    for (const route of own) {
      expect(route.path, route.route).toMatch(/^\/v1\/(me|auth)(\/|$)/);
    }
  });

  it('la llave de los vigilantes solo abre /ops (B44)', () => {
    const monitor = routes.filter((route) => route.access === 'monitor');
    expect(monitor.map((route) => route.path)).toEqual(['/ops/status']);
  });

  it('solo son públicas las rutas autorizadas sin sesión', () => {
    const open = publicPaths(routes);
    const entries = open.filter((path) => PUBLIC_ENTRY_PATHS.has(path));
    expect(entries.sort()).toEqual([...PUBLIC_ENTRY_PATHS].sort());
    expect(open.filter((path) => !isAuthorizedPublicPath(path))).toEqual([]);
  });
});

// B16: los comentarios y adjuntos dejan el permiso al módulo dueño del registro.
describe('las rutas «según el registro»', () => {
  let routes: RouteDeclaration[] = [];

  beforeAll(async () => {
    const real = await createTestApp();
    routes = routeDeclarations(real);
    await real.close();
  });

  afterAll(() => {
    routes = [];
  });

  it('«según el registro» solo se usa en comentarios, adjuntos y el historial de reportes', () => {
    const record = routes.filter((route) => route.access === 'record');
    expect(record.length).toBeGreaterThan(0);
    for (const route of record) {
      expect(route.path, route.route).toMatch(/^\/v1\/(comments|attachments|reports)(\/|$)/);
    }
  });
});
