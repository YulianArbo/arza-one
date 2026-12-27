import {
  MIN_APPRENTICE_AGE,
  SOCIAL_SECURITY,
  SOCIAL_SECURITY_KINDS,
  VOLUNTARY_PLANS_CATALOG,
  type PersonalRecord,
  type SaveRecordSection,
  type SocialSecurityRecord,
} from '@arza/contracts';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import {
  addDays,
  bogotaToday,
  isActiveCatalogCode,
  placeName,
  toCalendarDate,
} from '../../core/index.js';
import { isAttachableFile } from '../../doc/index.js';
import { ageOn, isMinorOn, riskCoverageStart } from '../domain/employee-record.js';
import {
  personalColumns,
  readPersonal,
  readSection,
  writeSection,
  type StoredReferences,
  type Verified,
} from './employee-record-store.js';
import { hrInvalid, type HrActor } from './hr-support.js';

// Guardar una sección de la ficha (B52): valores de catálogo, fechas posibles y soportes revisados
// por el antivirus. Un estudio o una experiencia que cambia pierde su verificación.

export interface SaveContext {
  readonly principal: Principal;
  readonly actor: HrActor;
  readonly cipher: FieldCipher;
  readonly employee: HrEmployee;
  readonly version: number;
}

type Input<S extends SaveRecordSection['section']> = Extract<
  SaveRecordSection,
  { section: S }
>['data'];

/** Los archivos que no estaban antes deben ser de quien guarda y estar limpios. */
async function assertNewFiles(
  tx: TenantTransaction,
  principal: Principal,
  files: readonly (string | null)[],
  before: readonly (string | null)[],
): Promise<void> {
  for (const file of new Set(files)) {
    if (file === null || before.includes(file)) continue;
    if (await isAttachableFile(tx, principal, file)) continue;
    throw hrInvalid('El soporte no está disponible: súbalo y espere la revisión del antivirus.');
  }
}

const MINOR =
  'La persona es menor de edad para la fecha de ingreso. Su vinculación necesita la autorización del inspector del trabajo (Ley 1098 de 2006, art. 113).';

/** Solo un aprendiz de 15 años o más puede ser menor; su contrato exige la autorización. */
function assertAge(employee: HrEmployee, birthDate: string): void {
  const hireDate = toCalendarDate(employee.hireDate);
  if (!isMinorOn(birthDate, hireDate)) return;
  if (employee.contractType !== 'apprenticeship') throw hrInvalid(MINOR);
  if (ageOn(birthDate, hireDate) < MIN_APPRENTICE_AGE) {
    throw hrInvalid('La edad mínima para el contrato de aprendizaje es 15 años.');
  }
}

async function assertPersonal(
  tx: TenantTransaction,
  { actor, employee }: SaveContext,
  input: PersonalRecord,
): Promise<void> {
  const today = bogotaToday(actor.at);
  if (input.birth_date > today || input.id_issued_on > today) {
    throw hrInvalid('Las fechas de nacimiento y de expedición no pueden ser posteriores a hoy.');
  }
  assertAge(employee, input.birth_date);
  if (placeName(input.municipality_code) === undefined) {
    throw hrInvalid('El municipio no está en la lista.');
  }
  for (const person of input.beneficiaries) {
    if (person.birth_date > today) {
      throw hrInvalid('La fecha de nacimiento de un beneficiario no puede ser posterior a hoy.');
    }
    if (!(await isActiveCatalogCode(tx, 'identification_types', person.id_type))) {
      throw hrInvalid('Elija de la lista el tipo de documento del beneficiario.');
    }
  }
}

async function savePersonal(
  tx: TenantTransaction,
  context: SaveContext,
  input: PersonalRecord,
): Promise<string[]> {
  await assertPersonal(tx, context, input);
  const { cipher, employee, version } = context;
  const before = readPersonal(cipher, employee);
  const { count } = await tx.hrEmployee.updateMany({
    where: { id: employee.id, version, deletedAt: null },
    data: personalColumns(cipher, employee, input),
  });
  if (count === 0) throw versionConflict();
  return changedKeys(before, input);
}

/** Nombres de los campos que cambiaron; nunca sus valores. */
function changedKeys(before: object, after: object): string[] {
  const old = new Map<string, unknown>(Object.entries(before));
  return Object.entries(after)
    .filter(([key, value]) => JSON.stringify(old.get(key) ?? null) !== JSON.stringify(value))
    .map(([key]) => key);
}

interface SupportedItem {
  readonly id: string;
  readonly support_file_id: string | null;
}

/** Conserva la verificación de lo que no cambió. */
function keepVerified<T extends SupportedItem>(
  items: readonly T[],
  before: readonly (T & Verified)[],
): (T & Verified)[] {
  return items.map((item) => {
    const old = before.find(({ id }) => id === item.id);
    const none = { verified_by: null, verified_on: null };
    if (old === undefined || changedKeys(old, item).length > 0) return { ...item, ...none };
    return { ...item, verified_by: old.verified_by, verified_on: old.verified_on };
  });
}

function assertUniqueItems(items: readonly { readonly id: string }[]): void {
  if (new Set(items.map(({ id }) => id)).size !== items.length)
    throw hrInvalid('Hay filas repetidas.');
}

async function saveSupported<S extends 'studies' | 'experience'>(
  tx: TenantTransaction,
  context: SaveContext,
  section: S,
  input: Input<S>,
): Promise<string[]> {
  const { data: before } = await readSection(tx, context.cipher, context.employee, section);
  const items: readonly SupportedItem[] = input;
  const old: readonly (SupportedItem & Verified)[] = before;
  assertUniqueItems(items);
  const files = (rows: readonly SupportedItem[]) => rows.map((row) => row.support_file_id);
  await assertNewFiles(tx, context.principal, files(items), files(old));
  const data = keepVerified(items, old) as unknown as typeof before;
  await writeSection(tx, context.cipher, context.employee, {
    section,
    version: context.version,
    data,
  });
  return [section];
}

/** Quien registra un resultado nuevo queda como quien verificó. */
function withChecker<T extends { readonly id: string; readonly result: unknown }>(
  items: readonly T[],
  before: readonly (T & { readonly checked_by: string | null })[],
  userId: string,
): (T & { readonly checked_by: string | null })[] {
  return items.map((item) => {
    if (item.result === null) return { ...item, checked_by: null };
    const old = before.find(({ id }) => id === item.id);
    const same = old !== undefined && changedKeys(old, item).length === 0;
    return { ...item, checked_by: same ? old.checked_by : userId };
  });
}

async function saveReferences(
  tx: TenantTransaction,
  context: SaveContext,
  input: Input<'references'>,
): Promise<string[]> {
  const today = bogotaToday(context.actor.at);
  const checks = [...input.references, ...input.background];
  if (checks.some(({ checked_on }) => checked_on !== null && checked_on > today)) {
    throw hrInvalid('La fecha de una verificación no puede ser posterior a hoy.');
  }
  assertUniqueItems(checks);
  const { data: before } = await readSection(tx, context.cipher, context.employee, 'references');
  const { userId } = context.actor;
  const data: StoredReferences = {
    references: withChecker(input.references, before.references, userId),
    background: withChecker(input.background, before.background, userId),
  };
  await writeSection(tx, context.cipher, context.employee, {
    section: 'references',
    version: context.version,
    data,
  });
  return changedKeys(before, data);
}

/** Días que puede adelantarse una afiliación. */
const AFFILIATION_AHEAD_DAYS = 30;

async function assertEntities(
  tx: TenantTransaction,
  input: SocialSecurityRecord,
  before: SocialSecurityRecord | null,
): Promise<void> {
  const plan = {
    label: 'plan voluntario',
    catalog: VOLUNTARY_PLANS_CATALOG,
    now: input.voluntary_plan?.entity ?? null,
    old: before?.voluntary_plan?.entity ?? null,
  };
  const affiliations = SOCIAL_SECURITY_KINDS.map((kind) => ({
    ...SOCIAL_SECURITY[kind],
    now: input[kind].entity,
    old: before?.[kind].entity ?? null,
  }));
  for (const { label, catalog, now, old } of [...affiliations, plan]) {
    // Una entidad que se desactivó se conserva en la ficha, pero no se puede elegir de nuevo.
    if (now === null || now === old || (await isActiveCatalogCode(tx, catalog, now))) continue;
    throw hrInvalid(`Elija de la lista la entidad de ${label}.`);
  }
}

function assertAffiliationDates(context: SaveContext, input: SocialSecurityRecord): void {
  const latest = addDays(bogotaToday(context.actor.at), AFFILIATION_AHEAD_DAYS);
  const born = readPersonal(context.cipher, context.employee).birth_date ?? null;
  for (const kind of SOCIAL_SECURITY_KINDS) {
    const date = input[kind].affiliated_on;
    if (date === null) continue;
    if (date > latest || (born !== null && date < born)) {
      throw hrInvalid(
        `Revise la fecha de afiliación de ${SOCIAL_SECURITY[kind].label}: no puede ser anterior al nacimiento ni pasar de ${String(AFFILIATION_AHEAD_DAYS)} días desde hoy.`,
      );
    }
  }
}

async function saveSocialSecurity(
  tx: TenantTransaction,
  context: SaveContext,
  input: SocialSecurityRecord,
): Promise<string[]> {
  const { cipher, employee, version, principal } = context;
  const { data: before } = await readSection(tx, cipher, employee, 'social_security');
  assertAffiliationDates(context, input);
  await assertEntities(tx, input, before);
  const files = (record: SocialSecurityRecord | null) =>
    record === null ? [] : SOCIAL_SECURITY_KINDS.map((kind) => record[kind].support_file_id);
  await assertNewFiles(tx, principal, files(input), files(before));
  const { affiliated_on: affiliated } = input.risk;
  const coverage = affiliated === null ? null : riskCoverageStart(affiliated);
  const data = { ...input, risk: { ...input.risk, coverage_starts_on: coverage } };
  await writeSection(tx, cipher, employee, { section: 'social_security', version, data });
  return changedKeys(before ?? {}, data);
}

/** Guarda la sección y devuelve los nombres de lo que cambió, para la auditoría. */
export async function saveSection(
  tx: TenantTransaction,
  context: SaveContext,
  input: SaveRecordSection,
): Promise<string[]> {
  switch (input.section) {
    case 'personal':
      return savePersonal(tx, context, input.data);
    case 'studies':
      return saveSupported(tx, context, 'studies', input.data);
    case 'experience':
      return saveSupported(tx, context, 'experience', input.data);
    case 'references':
      return saveReferences(tx, context, input.data);
    case 'social_security':
      return saveSocialSecurity(tx, context, input.data);
  }
}
