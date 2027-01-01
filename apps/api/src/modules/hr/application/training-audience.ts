import type {
  SaveInternalTraining,
  TrainingAudience,
  TrainingAudienceOptions,
} from '@arza/contracts';

import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { orgChart, type ChartUnit } from '../../core/index.js';
import { positionOfUser } from '../../iam/index.js';
import {
  lineOf,
  recipientsOf,
  unitWithin,
  type StaffMember,
  type TrainingOrg,
  type TrainingScope,
} from '../domain/training-audience.js';
import { employeeRefs, hrInvalid, hrNotFound, type HrViewer } from './hr-support.js';

// Alcance de las capacitaciones internas (B53): se calcula aquí, con el organigrama de ese momento,
// en cada consulta y en cada escritura. Lo que mande la petición nunca lo amplía.

export interface OrgSnapshot extends TrainingOrg {
  readonly units: readonly ChartUnit[];
  readonly positionName: ReadonlyMap<string, string>;
}

/** Quien consulta o carga: su cargo principal y si puede ir a toda la empresa. */
export interface Loader {
  readonly userId: string;
  readonly positionId: string | null;
  readonly line: ReadonlySet<string>;
  readonly company: boolean;
  /** Talento humano ve todas las publicadas y puede cerrarlas. */
  readonly managesAll: boolean;
}

export async function orgSnapshot(tx: TenantTransaction): Promise<OrgSnapshot> {
  const { positions, units } = await orgChart(tx);
  const staff = await tx.hrEmployee.findMany({
    where: { status: 'active', deletedAt: null },
    select: { id: true, userId: true, partyId: true, positionId: true },
    orderBy: [{ hireDate: 'asc' }, { id: 'asc' }],
  });
  return {
    superiorOf: new Map(positions.map(({ id, reportsToId }) => [id, reportsToId])),
    unitOf: new Map(positions.map(({ id, orgUnitId }) => [id, orgUnitId])),
    unitParentOf: new Map(units.map(({ id, parentId }) => [id, parentId])),
    positionName: new Map(positions.map(({ id, name }) => [id, name])),
    units,
    staff,
  };
}

async function loaderOf(
  tx: TenantTransaction,
  viewer: HrViewer,
  org: OrgSnapshot,
): Promise<Loader> {
  const { principal, ability } = viewer;
  const positionId = await positionOfUser(tx, principal.userId);
  return {
    userId: principal.userId,
    positionId,
    line: lineOf(org, positionId),
    company: hasUnconditionalPermission(ability, 'hr.training.company'),
    managesAll: hasUnconditionalPermission(ability, 'hr.training.manage'),
  };
}

/** Solo carga quien tiene equipo en el organigrama o el permiso de toda la compañía. */
export function assertLoads(loader: Loader): void {
  if (loader.line.size === 0 && !loader.company) throw permissionDenied();
}

/** Nombre del área de un cargo. */
export function areaOf(org: OrgSnapshot, positionId: string): { id: string; name: string } {
  const id = org.unitOf.get(positionId) ?? positionId;
  return { id, name: org.units.find((unit) => unit.id === id)?.name ?? 'Sin área' };
}

/** Nombre de un área por su identificador. */
export function areaNameOf(org: OrgSnapshot, areaId: string | null): string {
  return org.units.find(({ id }) => id === areaId)?.name ?? 'Área';
}

export function positionNameOf(org: OrgSnapshot, positionId: string | null): string | null {
  return positionId === null ? null : (org.positionName.get(positionId) ?? null);
}

/** Áreas donde la línea tiene cargos: las que un jefe puede escoger. */
function areasOfLine(org: OrgSnapshot, line: ReadonlySet<string>): ChartUnit[] {
  const ids = new Set([...line].map((position) => org.unitOf.get(position)));
  return org.units.filter(({ id }) => ids.has(id));
}

/**
 * El alcance que pide, ya revisado contra la línea de quien la carga. Un área o una persona de otra
 * gerencia responde igual que si no existiera.
 */
export function scopeFor(
  org: OrgSnapshot,
  loader: Loader,
  input: Pick<SaveInternalTraining, 'audience' | 'area_id' | 'employee_ids'>,
): TrainingScope {
  assertLoads(loader);
  const base = {
    audience: input.audience,
    areaId: input.area_id,
    employeeIds: input.employee_ids,
    companyWide: false,
    ownerId: loader.userId,
    ownerPositionId: loader.positionId,
  };
  if (input.audience === 'company') {
    if (!loader.company) throw permissionDenied();
    return { ...base, companyWide: true };
  }
  if (input.audience === 'people') return peopleScope(org, loader, base);
  if (loader.line.size === 0) throw permissionDenied();
  const areas = areasOfLine(org, loader.line);
  if (input.area_id !== null && !areas.some(({ id }) => id === input.area_id)) {
    throw hrNotFound('El área no existe en su equipo.');
  }
  return base;
}

function peopleScope(org: OrgSnapshot, loader: Loader, base: TrainingScope): TrainingScope {
  if (
    base.employeeIds.some((id) => org.staff.find((one) => one.id === id)?.userId === loader.userId)
  )
    throw hrInvalid('Usted carga la capacitación: no se cuenta entre las personas.');
  const reached = (scope: TrainingScope) =>
    recipientsOf(org, scope).length === scope.employeeIds.length;
  if (loader.line.size > 0 && reached(base)) return base;
  const companyScope = { ...base, companyWide: true };
  if (loader.company && reached(companyScope)) return companyScope;
  throw hrNotFound('Alguna persona no existe en su equipo.');
}

/** Áreas sin ningún cargo, ni suyo ni de lo que tienen dentro: nadie de ahí recibe nada. */
function emptyAreas(org: OrgSnapshot, loader: Loader): string[] {
  const used = new Set(org.unitOf.values());
  const own = new Set(
    org.units
      .filter((unit) => unit.ownerPositionId !== null && unit.ownerPositionId === loader.positionId)
      .concat(areasOfLine(org, loader.line))
      .flatMap(({ id }) => [...unitWithin(org, id)]),
  );
  return org.units
    .filter(({ id, isActive }) => isActive && (loader.company || own.has(id)))
    .filter(({ id }) => ![...unitWithin(org, id)].some((unit) => used.has(unit)))
    .map(({ name }) => name);
}

/** A cuántas personas llegaría cada opción, y cuáles puede escoger. */
export async function audienceOptions(
  tx: TenantTransaction,
  org: OrgSnapshot,
  loader: Loader,
): Promise<TrainingAudienceOptions> {
  assertLoads(loader);
  const reached = (audience: TrainingAudience, areaId: string | null = null): StaffMember[] =>
    recipientsOf(org, {
      audience,
      areaId,
      employeeIds: [],
      companyWide: audience === 'company',
      ownerId: loader.userId,
      ownerPositionId: loader.positionId,
    });
  const leads = loader.line.size > 0;
  const people = reached(loader.company ? 'company' : 'team');
  const names = await employeeRefs(tx, people);
  return {
    direct: leads ? reached('direct').length : null,
    team: leads ? reached('team').length : null,
    company: loader.company ? people.length : null,
    areas: areasOfLine(org, loader.line).map(({ id, name }) => ({
      id,
      name,
      people: reached('area', id).length,
    })),
    people: people.map(({ id, positionId }) => ({
      id,
      name: names.get(id)?.name ?? 'Colaborador',
      position: positionNameOf(org, positionId) ?? 'Sin cargo',
      area: areaOf(org, positionId).name,
    })),
    empty_areas: emptyAreas(org, loader),
  };
}

/** La transacción de quien carga o consulta, con el organigrama de ese momento. */
export interface LoaderContext {
  readonly tx: TenantTransaction;
  readonly org: OrgSnapshot;
  readonly loader: Loader;
}

export async function asLoader<T>(
  database: DatabaseService,
  viewer: HrViewer,
  work: (context: LoaderContext) => Promise<T>,
): Promise<T> {
  return database.withTenant(viewer.principal, async (tx) => {
    const org = await orgSnapshot(tx);
    return work({ tx, org, loader: await loaderOf(tx, viewer, org) });
  });
}
