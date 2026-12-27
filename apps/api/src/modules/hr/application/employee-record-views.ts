import {
  personalPhoneSchema,
  type RecordSectionResponse,
  type VerificationStatus,
} from '@arza/contracts';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, catalogLabels, placeName, toCalendarDate } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import { experienceMonths, isMinorOn, riskProblem } from '../domain/employee-record.js';
import {
  readPersonal,
  readSection,
  type PersonalDraft,
  type Verified,
} from './employee-record-store.js';
import { refOf, userRefs } from './hr-support.js';

// Lo que muestra cada pestaña de la ficha (B52).

export interface SectionQuery {
  readonly cipher: FieldCipher;
  readonly employee: HrEmployee;
  readonly at: Date;
  /** Ve los beneficiarios menores de edad (Ley 1581 de 2012, art. 7). */
  readonly seesMinors: boolean;
}

type View<S extends RecordSectionResponse['section']> = Extract<
  RecordSectionResponse,
  { section: S }
>;

type Person = Awaited<ReturnType<typeof candidateParties>> extends Map<string, infer P> ? P : never;

async function identityOf(
  tx: TenantTransaction,
  person: Person | undefined,
): Promise<View<'personal'>['identity']> {
  const types = await catalogLabels(tx, 'identification_types');
  const type = person?.idType ?? null;
  return {
    id_type: type,
    id_type_label: type === null ? null : (types.get(type) ?? type),
    id_number: person?.idNumber ?? null,
    first_name: person?.firstName ?? null,
    last_name: person?.lastName ?? null,
  };
}

/** Hay beneficiarios menores de edad ese día. */
export function hasMinors(query: Pick<SectionQuery, 'cipher' | 'employee' | 'at'>): boolean {
  const today = bogotaToday(query.at);
  const { beneficiaries = [] } = readPersonal(query.cipher, query.employee);
  return beneficiaries.some((person) => isMinorOn(person.birth_date, today));
}

/** Lo que la persona ya dio en su candidatura o registro no se vuelve a pedir. */
function withPartyContact(data: PersonalDraft, person: Person | undefined): PersonalDraft {
  const phone = personalPhoneSchema.safeParse(person?.phone);
  return {
    ...data,
    personal_email: data.personal_email ?? person?.email ?? null,
    personal_phone: data.personal_phone ?? phone.data,
  };
}

async function personalView(tx: TenantTransaction, query: SectionQuery): Promise<View<'personal'>> {
  const { employee, seesMinors } = query;
  const person = (await candidateParties(tx, [employee.partyId])).get(employee.partyId);
  const data = withPartyContact(readPersonal(query.cipher, employee), person);
  const today = bogotaToday(query.at);
  const hidden = !seesMinors && hasMinors(query);
  const adults = data.beneficiaries?.filter((person) => !isMinorOn(person.birth_date, today));
  return {
    section: 'personal',
    version: employee.version,
    identity: await identityOf(tx, person),
    place: placeName(data.municipality_code ?? '') ?? null,
    data: hidden ? { ...data, beneficiaries: adults } : data,
    minors_hidden: hidden,
  };
}

function verificationOf(
  item: Verified & { readonly support_file_id: string | null },
): VerificationStatus {
  if (item.support_file_id === null) return 'missing_support';
  return item.verified_by === null ? 'in_review' : 'verified';
}

async function verifiedRows<T extends Verified & { readonly support_file_id: string | null }>(
  tx: TenantTransaction,
  rows: readonly T[],
) {
  const people = await userRefs(
    tx,
    rows.map((row) => row.verified_by),
  );
  return rows.map((row) => ({
    ...row,
    verification: verificationOf(row),
    verified_by: refOf(people, row.verified_by),
  }));
}

async function referencesView(
  tx: TenantTransaction,
  { cipher, employee }: SectionQuery,
): Promise<View<'references'>> {
  const { version, data } = await readSection(tx, cipher, employee, 'references');
  const people = await userRefs(
    tx,
    [...data.references, ...data.background].map((row) => row.checked_by),
  );
  const named = <T extends { readonly checked_by: string | null }>(rows: readonly T[]) =>
    rows.map((row) => ({ ...row, checked_by: refOf(people, row.checked_by) }));
  return {
    section: 'references',
    version,
    data: { references: named(data.references), background: named(data.background) },
  };
}

/** La sección con lo que puede ver quien consulta. */
export async function sectionView(
  tx: TenantTransaction,
  query: SectionQuery,
  section: RecordSectionResponse['section'],
): Promise<RecordSectionResponse> {
  const { cipher, employee } = query;
  switch (section) {
    case 'personal':
      return personalView(tx, query);
    case 'references':
      return referencesView(tx, query);
    case 'studies': {
      const { version, data } = await readSection(tx, cipher, employee, section);
      return { section, version, data: await verifiedRows(tx, data) };
    }
    case 'experience': {
      const { version, data } = await readSection(tx, cipher, employee, section);
      const months = experienceMonths(data, bogotaToday(query.at));
      return { section, version, data: await verifiedRows(tx, data), total_months: months };
    }
    case 'social_security': {
      const { version, data } = await readSection(tx, cipher, employee, section);
      const problem = riskProblem(data, toCalendarDate(employee.hireDate));
      return { section, version, data, risk_problem: problem };
    }
  }
}
