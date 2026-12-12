import type { TenantTransaction } from '../../../platform/database/tenant-context.js';

// Sedes para otros módulos (B51, E7): Talento Humano guarda la sede de trabajo del colaborador y SST
// limita un peligro a ciertas sedes. Ambos piden aquí el nombre y si la sede sigue activa.

export interface SiteSummary {
  readonly id: string;
  readonly name: string;
  readonly isActive: boolean;
}

/** Sedes que existen (también las inactivas), por identificador. */
export async function sitesById(
  tx: TenantTransaction,
  ids: readonly string[],
): Promise<Map<string, SiteSummary>> {
  if (ids.length === 0) return new Map();
  const sites = await tx.site.findMany({
    where: { id: { in: [...new Set(ids)] }, deletedAt: null },
    select: { id: true, name: true, isActive: true },
  });
  return new Map(sites.map((site) => [site.id, site]));
}

/**
 * Dirección de la sede principal activa, como «dirección · ciudad», para el sitio público
 * (vitrina inmersiva, 12/2026). null si la empresa no tiene sede principal activa.
 */
export async function mainSiteAddress(tx: TenantTransaction): Promise<string | null> {
  const site = await tx.site.findFirst({
    where: { isMain: true, isActive: true, deletedAt: null },
    select: { address: true, city: true },
  });
  if (site === null) return null;
  return `${site.address} · ${site.city}`;
}
