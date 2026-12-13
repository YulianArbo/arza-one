import { publicSiteProfileSchema, siteProfileSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { SiteScenario } from './support/site-scenario.js';

// Datos de la empresa en el sitio público (vitrina inmersiva, E4, 12/2026): quien administra el
// sitio los guarda con bloqueo optimista y auditoría; el visitante ve solo lo lleno, y cada empresa
// edita solo los suyos. Datos ficticios.

const scenario = new SiteScenario('sitio datos');

const EMPTY_SOCIAL = {
  facebook: '',
  instagram: '',
  x: '',
  linkedin: '',
  youtube: '',
  tiktok: '',
};

function profile(overrides: object = {}) {
  return {
    phone: '+57 601 000 0000',
    whatsapp: '',
    email: 'contacto@empresa.test',
    hours: 'Lunes a viernes, 8:00 a. m. a 5:00 p. m.',
    social: { ...EMPTY_SOCIAL, linkedin: 'https://www.linkedin.com/company/empresa-ficticia' },
    ...overrides,
  };
}

it('se guarda por primera vez, se edita con su versión y el visitante ve solo lo lleno', async () => {
  const sales = await scenario.person('comercial-datos', ['COMERCIAL']);
  const before = publicSiteProfileSchema.parse((await scenario.publicGet('profile')).body);
  expect(before.tax_id).not.toBeNull();
  expect((await scenario.putProfile('/v1/site/profile', sales.session, profile())).status).toBe(
    204,
  );
  const visible = publicSiteProfileSchema.parse((await scenario.publicGet('profile')).body);
  expect(visible).toMatchObject({
    phone: '+57 601 000 0000',
    whatsapp: null,
    email: 'contacto@empresa.test',
    social: { linkedin: 'https://www.linkedin.com/company/empresa-ficticia', facebook: null },
  });
  const admin = siteProfileSchema.parse(
    (await scenario.get('/v1/site/profile', sales.session)).body,
  );
  expect(admin.version).toBe(1);
  const edited = profile({ phone: '' });
  expect((await scenario.putProfile('/v1/site/profile', sales.session, edited, 1)).status).toBe(
    204,
  );
  expect((await scenario.putProfile('/v1/site/profile', sales.session, edited, 1)).status).toBe(
    409,
  );
  expect((await scenario.putProfile('/v1/site/profile', sales.session, edited)).status).toBe(409);
  const after = publicSiteProfileSchema.parse((await scenario.publicGet('profile')).body);
  expect(after.phone).toBeNull();
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityType: 'web_site_profile' }, orderBy: { seq: 'asc' } }),
  );
  expect(audit.map((event) => event.action)).toEqual([
    'web.site_profile.update',
    'web.site_profile.update',
  ]);
});

it('rechaza una red que no es de su dominio, sin https o un correo inválido', async () => {
  const sales = await scenario.person('comercial-validacion', ['COMERCIAL']);
  const wrongHost = profile({ social: { ...EMPTY_SOCIAL, facebook: 'https://sitio.test/perfil' } });
  const plainHttp = profile({ social: { ...EMPTY_SOCIAL, x: 'http://x.com/empresa' } });
  for (const body of [wrongHost, plainHttp, profile({ email: 'no-es-correo' })]) {
    expect((await scenario.putProfile('/v1/site/profile', sales.session, body)).status).toBe(422);
  }
});

it('sin permiso no se edita y cada empresa edita solo sus datos', async () => {
  const [worker, stranger] = await Promise.all([
    scenario.person('colaborador-datos', ['COLABORADOR']),
    scenario.person('comercial-ajeno-datos', ['COMERCIAL'], { tenantId: scenario.otherTenant.id }),
  ]);
  expect((await scenario.get('/v1/site/profile', worker.session)).status).toBe(403);
  expect((await scenario.putProfile('/v1/site/profile', worker.session, profile())).status).toBe(
    403,
  );
  const foreign = profile({ email: 'ajeno@otra.test' });
  expect((await scenario.putProfile('/v1/site/profile', stranger.session, foreign)).status).toBe(
    204,
  );
  const visible = publicSiteProfileSchema.parse((await scenario.publicGet('profile')).body);
  expect(visible.email).not.toBe('ajeno@otra.test');
  const own = siteProfileSchema.parse(
    (await scenario.get('/v1/site/profile', stranger.session)).body,
  );
  expect(own.email).toBe('ajeno@otra.test');
});
