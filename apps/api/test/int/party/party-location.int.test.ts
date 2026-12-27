import {
  catalogDetailResponseSchema,
  municipalityListResponseSchema,
  neighborhoodListResponseSchema,
  referenceListResponseSchema,
} from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { errorCode } from '../iam/support/iam-fixtures.js';
import { PartyScenario, organizationBody } from './support/party-scenario.js';

// Banco de ubicaciones y su uso en Terceros (ajuste del 22/12/2026, etapa 2).

const scenario = new PartyScenario('ubicaciones');

const BARRANQUILLA = '/v1/locations/municipalities/08001/neighborhoods';

describe('banco de ubicaciones', () => {
  it('quien consulta la organización ve municipios, localidades y barrios', async () => {
    const { session } = await scenario.person('colaborador', ['COLABORADOR']);
    const list = await scenario.get('/v1/locations/municipalities', session);
    expect(municipalityListResponseSchema.parse(list.body).departments).toHaveLength(33);
    const { data } = neighborhoodListResponseSchema.parse(
      (await scenario.get(BARRANQUILLA, session)).body,
    );
    expect(data?.zones.map((zone) => zone.name)).toContain('Riomar');
  });

  it('un usuario del portal no las consulta y un código inventado no existe', async () => {
    const portal = await scenario.person('portal', ['CLIENTE_USUARIO'], { kind: 'portal' });
    for (const path of ['/v1/locations/municipalities', BARRANQUILLA]) {
      expect(errorCode(await scenario.get(path, portal.session))).toBe('PERMISSION_DENIED');
    }
    const { session } = await scenario.sales();
    const missing = await scenario.get('/v1/locations/municipalities/99999/neighborhoods', session);
    expect(missing.status).toBe(404);
    const invalid = await scenario.get('/v1/locations/municipalities/x/neighborhoods', session);
    expect(invalid.status).toBeGreaterThanOrEqual(400);
    expect(invalid.status).toBeLessThan(500);
  });
});

describe('listas oficiales para sugerir', () => {
  const SENA = '/v1/reference-lists/institutions?q=sena';

  it('sugiere a quien consulta la organización y exige dos letras y una lista conocida', async () => {
    const { session } = await scenario.sales();
    const found = referenceListResponseSchema.parse((await scenario.get(SENA, session)).body);
    expect(found.data).toContain('SERVICIO NACIONAL DE APRENDIZAJE-SENA');
    for (const path of [
      '/v1/reference-lists/institutions?q=s',
      '/v1/reference-lists/otra?q=sena',
    ]) {
      expect((await scenario.get(path, session)).status).toBe(422);
    }
  });

  it('un usuario del portal no las consulta', async () => {
    const portal = await scenario.person('portal-listas', ['CLIENTE_USUARIO'], { kind: 'portal' });
    expect(errorCode(await scenario.get(SENA, portal.session))).toBe('PERMISSION_DENIED');
  });
});

describe('ubicación del tercero', () => {
  it('guarda municipio, localidad y barrio, y la ciudad sale de la lista', async () => {
    const sales = await scenario.sales();
    const place = { municipality_code: '08001', zone: 'Riomar', neighborhood: 'Villa Santos' };
    const id = await scenario.party(sales, organizationBody({ ...place, city: 'Otra cosa' }));
    expect(await scenario.detail(sales, id)).toMatchObject({
      ...place,
      city: 'Barranquilla, Atlántico',
      rural_area: null,
    });
  });

  it('en un municipio guarda la vereda, y no admite barrio y vereda a la vez', async () => {
    const sales = await scenario.sales();
    const place = { municipality_code: '05002', rural_area: 'El Guaico' };
    const id = await scenario.party(sales, organizationBody(place));
    expect(await scenario.detail(sales, id)).toMatchObject({ ...place, neighborhood: null });
    const both = organizationBody({ ...place, neighborhood: 'Centro' });
    expect((await scenario.post('/v1/parties', sales.session, both)).status).toBe(422);
    await expect(
      scenario.inTenant((tx) => tx.party.update({ where: { id }, data: { neighborhood: 'X' } })),
    ).rejects.toThrow();
  });

  it('rechaza un municipio que no existe', async () => {
    const sales = await scenario.sales();
    const body = organizationBody({ municipality_code: '99999' });
    expect(errorCode(await scenario.post('/v1/parties', sales.session, body))).toBe(
      'PARTY_CATALOG_VALUE_INVALID',
    );
  });
});

describe('listas oficiales', () => {
  it('las EPS llegan con su fuente, la fecha de corte y el régimen', async () => {
    const { session } = await scenario.sales();
    const response = await scenario.get('/v1/catalogs/hr_health_insurers', session);
    const catalog = catalogDetailResponseSchema.parse(response.body);
    expect(catalog).toMatchObject({ source_date: '2025-06-05', item_count: 29 });
    expect(catalog.items.find((item) => item.code === 'EPS005')).toMatchObject({
      label: 'EPS Sanitas',
      details: { nit: '800251440', regime: 'Contributivo' },
    });
  });
});
