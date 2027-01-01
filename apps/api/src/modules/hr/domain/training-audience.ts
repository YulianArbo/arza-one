import type { TrainingAudience, TrainingSource } from '@arza/contracts';

import { descendantsOf } from '../../core/index.js';

// A quién le llega una capacitación interna, según el organigrama (B53). Todo sale de la línea de
// quien la carga: su cargo principal y los que dependen de él, en todos los niveles.

/** Un colaborador activo, con su cargo principal. */
export interface StaffMember {
  readonly id: string;
  readonly userId: string | null;
  readonly partyId: string;
  readonly positionId: string;
}

export interface TrainingOrg {
  /** Jefe de cada cargo. */
  readonly superiorOf: ReadonlyMap<string, string | null>;
  /** Área de cada cargo. */
  readonly unitOf: ReadonlyMap<string, string>;
  /** Área a la que pertenece cada área. */
  readonly unitParentOf: ReadonlyMap<string, string | null>;
  readonly staff: readonly StaffMember[];
}

/** A quién va y quién la cargó, como queda guardado. */
export interface TrainingScope {
  readonly audience: TrainingAudience;
  readonly areaId: string | null;
  readonly employeeIds: readonly string[];
  readonly companyWide: boolean;
  readonly ownerId: string;
  readonly ownerPositionId: string | null;
}

/** Cargos por debajo de uno, en todos los niveles; ninguno si la persona no tiene cargo. */
export function lineOf(org: TrainingOrg, positionId: string | null): ReadonlySet<string> {
  return positionId === null ? new Set() : descendantsOf(positionId, org.superiorOf);
}

/** El área con todo lo que tiene dentro. */
export function unitWithin(org: TrainingOrg, unitId: string): ReadonlySet<string> {
  return new Set([unitId, ...descendantsOf(unitId, org.unitParentOf)]);
}

function reaches(org: TrainingOrg, scope: TrainingScope): (member: StaffMember) => boolean {
  if (scope.audience === 'company') return () => true;
  const chosen = new Set(scope.employeeIds);
  if (scope.companyWide) return ({ id }) => chosen.has(id);
  const line = lineOf(org, scope.ownerPositionId);
  const area = scope.areaId === null ? null : unitWithin(org, scope.areaId);
  const rules: Record<Exclude<TrainingAudience, 'company'>, (member: StaffMember) => boolean> = {
    direct: ({ positionId }) => org.superiorOf.get(positionId) === scope.ownerPositionId,
    team: () => true,
    area: ({ positionId }) => area?.has(org.unitOf.get(positionId) ?? '') ?? false,
    people: ({ id }) => chosen.has(id),
  };
  const rule = rules[scope.audience];
  return (member) => line.has(member.positionId) && rule(member);
}

/** Las personas a las que les llega hoy. Quien la carga no se cuenta (A9). */
export function recipientsOf(org: TrainingOrg, scope: TrainingScope): StaffMember[] {
  const isReached = reaches(org, scope);
  return org.staff.filter((member) => member.userId !== scope.ownerId && isReached(member));
}

/** De dónde le llega a una persona: la compañía, su jefe inmediato o un jefe más arriba. */
export function sourceFor(
  org: TrainingOrg,
  scope: Pick<TrainingScope, 'companyWide' | 'ownerPositionId'>,
  positionId: string,
): TrainingSource {
  if (scope.companyWide) return 'company';
  return org.superiorOf.get(positionId) === scope.ownerPositionId ? 'manager' : 'line';
}

/** El cargo de quien la cargó está en la misma línea: por encima o por debajo. */
export function sameLine(org: TrainingOrg, positionId: string, other: string | null): boolean {
  if (other === null) return false;
  return (
    positionId === other || lineOf(org, positionId).has(other) || lineOf(org, other).has(positionId)
  );
}
