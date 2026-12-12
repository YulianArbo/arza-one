import type { SstRef } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { positionsById, sitesById } from '../../core/index.js';
import type { SstScope } from '../../hr/index.js';
import { sstInvalid, type SstActor } from './sst-support.js';

// A quién aplica un peligro de la matriz (B51, E7, decisión 57): los cargos expuestos y, si se
// indican, las sedes. Sin sedes aplica en todas. Quitar un cargo o una sede marca la fila como
// borrada, para que la auditoría y la historia sigan completas.

export interface HazardScope {
  readonly positions: readonly SstRef[];
  readonly sites: readonly SstRef[];
}

export interface ScopeInput {
  readonly position_ids: readonly string[];
  readonly site_ids: readonly string[];
}

/** Los cargos y las sedes deben existir y estar activos. */
export async function assertScope(tx: TenantTransaction, input: ScopeInput): Promise<void> {
  const positions = await positionsById(tx, input.position_ids);
  if (input.position_ids.some((id) => positions.get(id)?.isActive !== true)) {
    throw sstInvalid('Elija cargos activos del organigrama.');
  }
  const sites = await sitesById(tx, input.site_ids);
  if (input.site_ids.some((id) => sites.get(id)?.isActive !== true)) {
    throw sstInvalid('Elija sedes activas de la empresa.');
  }
}

interface Links {
  readonly kept: readonly { id: string; ref: string }[];
  readonly wanted: readonly string[];
}

/** Ids de las filas que sobran y referencias que faltan. */
function diff({ kept, wanted }: Links): { drop: string[]; add: string[] } {
  const present = new Set(kept.map(({ ref }) => ref));
  return {
    drop: kept.filter(({ ref }) => !wanted.includes(ref)).map(({ id }) => id),
    add: wanted.filter((ref) => !present.has(ref)),
  };
}

async function replacePositions(
  tx: TenantTransaction,
  actor: SstActor,
  hazardId: string,
  wanted: readonly string[],
): Promise<void> {
  const rows = await tx.sstHazardPosition.findMany({ where: { hazardId, deletedAt: null } });
  const { drop, add } = diff({ kept: rows.map((r) => ({ id: r.id, ref: r.positionId })), wanted });
  await tx.sstHazardPosition.updateMany({
    where: { id: { in: drop } },
    data: { deletedAt: actor.at },
  });
  await tx.sstHazardPosition.createMany({
    data: add.map((positionId) => ({ tenantId: actor.tenantId, hazardId, positionId })),
  });
}

async function replaceSites(
  tx: TenantTransaction,
  actor: SstActor,
  hazardId: string,
  wanted: readonly string[],
): Promise<void> {
  const rows = await tx.sstHazardSite.findMany({ where: { hazardId, deletedAt: null } });
  const { drop, add } = diff({ kept: rows.map((r) => ({ id: r.id, ref: r.siteId })), wanted });
  await tx.sstHazardSite.updateMany({ where: { id: { in: drop } }, data: { deletedAt: actor.at } });
  await tx.sstHazardSite.createMany({
    data: add.map((siteId) => ({ tenantId: actor.tenantId, hazardId, siteId })),
  });
}

/** Deja el peligro con exactamente estos cargos y sedes. */
export async function replaceScope(
  tx: TenantTransaction,
  actor: SstActor,
  hazardId: string,
  input: ScopeInput,
): Promise<void> {
  await replacePositions(tx, actor, hazardId, input.position_ids);
  await replaceSites(tx, actor, hazardId, input.site_ids);
}

/** Ids de cargos y sedes vigentes del peligro, separados por coma, para la auditoría. */
export async function scopeIds(
  tx: TenantTransaction,
  hazardId: string,
): Promise<{ position_ids: string; site_ids: string }> {
  const [positions, sites] = await Promise.all([
    tx.sstHazardPosition.findMany({ where: { hazardId, deletedAt: null } }),
    tx.sstHazardSite.findMany({ where: { hazardId, deletedAt: null } }),
  ]);
  return {
    position_ids: positions
      .map(({ positionId }) => positionId)
      .sort()
      .join(','),
    site_ids: sites
      .map(({ siteId }) => siteId)
      .sort()
      .join(','),
  };
}

/** Cargos y sedes con su nombre, por peligro. */
export async function scopesOf(
  tx: TenantTransaction,
  hazardIds: readonly string[],
): Promise<(hazardId: string) => HazardScope> {
  const where = { hazardId: { in: [...hazardIds] }, deletedAt: null };
  const [positionRows, siteRows] = await Promise.all([
    tx.sstHazardPosition.findMany({ where }),
    tx.sstHazardSite.findMany({ where }),
  ]);
  const positions = await positionsById(
    tx,
    positionRows.map(({ positionId }) => positionId),
  );
  const sites = await sitesById(
    tx,
    siteRows.map(({ siteId }) => siteId),
  );
  const name = (map: ReadonlyMap<string, { name: string }>, id: string) => ({
    id,
    name: map.get(id)?.name ?? 'No disponible',
  });
  return (hazardId) => ({
    positions: positionRows
      .filter((row) => row.hazardId === hazardId)
      .map((row) => name(positions, row.positionId)),
    sites: siteRows
      .filter((row) => row.hazardId === hazardId)
      .map((row) => name(sites, row.siteId)),
  });
}

/** Peligros de los cargos de la persona en su sede; sin sede, los de todas (decisión 58). */
export async function hazardIdsFor(tx: TenantTransaction, scope: SstScope): Promise<string[]> {
  const exposed = await tx.sstHazardPosition.findMany({
    where: { positionId: { in: [...scope.positionIds] }, deletedAt: null },
    select: { hazardId: true },
  });
  const candidates = [...new Set(exposed.map(({ hazardId }) => hazardId))];
  if (scope.siteId === null || candidates.length === 0) return candidates;
  const limited = await tx.sstHazardSite.findMany({
    where: { hazardId: { in: candidates }, deletedAt: null },
    select: { hazardId: true, siteId: true },
  });
  return candidates.filter((id) => {
    const sites = limited.filter(({ hazardId }) => hazardId === id);
    return sites.length === 0 || sites.some(({ siteId }) => siteId === scope.siteId);
  });
}
