import {
  personalRecordSchema,
  type BackgroundCheck,
  type EmployeeContact,
  type EmployeeReference,
  type Experience,
  type PersonalRecord,
  type RecordSection,
  type SocialSecurityRecord,
  type Study,
} from '@arza/contracts';
import { z } from 'zod';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import { encryptEmployeeContact, readEmployeeContact } from './employee-contact.js';

// Cómo se guarda la ficha del colaborador (B52). Cada sección es un documento cifrado y atado a su
// fila. Los datos personales van en la ficha, junto a los de contacto que el colaborador edita en
// Mi perfil: comparten la versión y ningún dato queda repetido.

/** Quién verificó un estudio o una experiencia, y cuándo. */
export interface Verified {
  readonly verified_by: string | null;
  readonly verified_on: string | null;
}
type StoredStudy = Study & Verified;
type StoredExperience = Experience & Verified;
export interface StoredReferences {
  readonly references: readonly (EmployeeReference & { readonly checked_by: string | null })[];
  readonly background: readonly (BackgroundCheck & { readonly checked_by: string | null })[];
}

/** Lo que guarda cada sección; los datos personales van aparte. */
export interface StoredSections {
  readonly studies: readonly StoredStudy[];
  readonly experience: readonly StoredExperience[];
  readonly references: StoredReferences;
  readonly social_security: SocialSecurityRecord | null;
}
export type StoredSection = keyof StoredSections;

const EMPTY: StoredSections = {
  studies: [],
  experience: [],
  references: { references: [], background: [] },
  social_security: null,
};

type Owner = Pick<HrEmployee, 'id' | 'tenantId'>;

function context(owner: Owner, section: RecordSection): string {
  return `hr.employee.record:${owner.tenantId}:${owner.id}:${section}`;
}

export async function readSection<S extends StoredSection>(
  tx: TenantTransaction,
  cipher: FieldCipher,
  owner: Owner,
  section: S,
): Promise<{ readonly version: number; readonly data: StoredSections[S] }> {
  const row = await tx.hrEmployeeRecordSection.findUnique({
    where: {
      tenantId_employeeId_section: { tenantId: owner.tenantId, employeeId: owner.id, section },
    },
  });
  if (row === null) return { version: 0, data: EMPTY[section] };
  const data = JSON.parse(cipher.decrypt(row.data, context(owner, section))) as StoredSections[S];
  return { version: row.version, data };
}

/** Guarda la sección si nadie la cambió desde la versión que vio quien edita. */
export async function writeSection<S extends StoredSection>(
  tx: TenantTransaction,
  cipher: FieldCipher,
  owner: Owner,
  change: { readonly section: S; readonly version: number; readonly data: StoredSections[S] },
): Promise<void> {
  const { section, version } = change;
  const data = cipher.encrypt(JSON.stringify(change.data), context(owner, section));
  const key = { tenantId: owner.tenantId, employeeId: owner.id, section };
  const { count } =
    version === 0
      ? await tx.hrEmployeeRecordSection.createMany({
          data: [{ ...key, data }],
          skipDuplicates: true,
        })
      : await tx.hrEmployeeRecordSection.updateMany({ where: { ...key, version }, data: { data } });
  if (count === 0) throw versionConflict();
}

type PersonalOwner = Owner & Pick<HrEmployee, 'personalContact' | 'personalDetails'>;

const personalFields = z.object(personalRecordSchema.shape).partial();
/** Datos personales a medio diligenciar. */
export type PersonalDraft = z.infer<typeof personalFields>;

/** Los datos personales guardados: los de contacto y los propios de la ficha. */
export function readPersonal(cipher: FieldCipher, owner: PersonalOwner): PersonalDraft {
  const contact = readEmployeeContact(cipher, owner);
  const details =
    owner.personalDetails === null
      ? {}
      : (JSON.parse(
          cipher.decrypt(owner.personalDetails, context(owner, 'personal')),
        ) as PersonalDraft);
  const known = Object.entries({ ...contact, ...details }).filter(([, value]) => value !== null);
  return personalFields.parse(Object.fromEntries(known));
}

const CONTACT_KEYS = [
  'personal_email',
  'personal_phone',
  'address',
  'emergency_contact',
  'municipality_code',
  'zone',
  'neighborhood',
  'rural_area',
] as const;

/** Reparte lo que se guarda entre el contacto (que también edita el colaborador) y la ficha. */
export function personalColumns(
  cipher: FieldCipher,
  owner: PersonalOwner,
  input: PersonalRecord,
): { readonly personalContact: string; readonly personalDetails: string } {
  const contact: EmployeeContact = {
    ...(Object.fromEntries(CONTACT_KEYS.map((key) => [key, input[key]])) as Omit<
      EmployeeContact,
      'relatives'
    >),
    relatives: readEmployeeContact(cipher, owner).relatives,
  };
  const details = Object.fromEntries(
    Object.entries(input).filter(([key]) => !(CONTACT_KEYS as readonly string[]).includes(key)),
  );
  return {
    personalContact: encryptEmployeeContact(cipher, owner, contact),
    personalDetails: cipher.encrypt(JSON.stringify(details), context(owner, 'personal')),
  };
}
