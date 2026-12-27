import { catalogItemDetailsSchema, createCatalogItemRequestSchema } from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { CATALOGS } from './core-seed-data.js';
import { ENTITY_CATALOGS } from './entity-seed-catalogs.js';

describe('listas oficiales de entidades', () => {
  it('cada catálogo dice su fuente y su fecha, y sus opciones cumplen el contrato', () => {
    expect(ENTITY_CATALOGS).toHaveLength(7);
    for (const catalog of ENTITY_CATALOGS) {
      expect(catalog.source?.date, catalog.key).toMatch(/^20\d{2}-\d{2}-\d{2}$/);
      for (const [code, label, details] of catalog.items) {
        expect(createCatalogItemRequestSchema.safeParse({ code, label }).success, code).toBe(true);
        expect(catalogItemDetailsSchema.optional().safeParse(details).success, code).toBe(true);
        expect(details?.nit ?? '800000000', code).toMatch(/^\d{9}$/);
      }
    }
  });

  it('ningún catálogo repite clave ni código', () => {
    const keys = CATALOGS.map((catalog) => catalog.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const { key, items } of CATALOGS) {
      expect(new Set(items.map(([code]) => code)).size, key).toBe(items.length);
    }
  });
});
