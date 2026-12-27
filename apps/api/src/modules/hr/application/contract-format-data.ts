import { SOCIAL_SECURITY, type SocialSecurityRecord } from '@arza/contracts';
import { signedOnTexts } from '@arza/templates';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { companySigner } from '../../contract/index.js';
import { bogotaToday, catalogLabels, companyIdentity, placeName } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import type { Texts } from '../domain/contract-texts.js';
import { readPersonal, readSection } from './employee-record-store.js';

// Los datos de la empresa y del colaborador que llevan los formatos oficiales de contratos y
// otrosíes (B52, etapa 4). La persona solo se escribe una vez, en su ficha: aquí se lee de ahí.

export interface PersonTexts {
  readonly texts: Texts;
  /** Lo que falta en la ficha, con el nombre que muestra la pantalla. */
  readonly missing: readonly string[];
}

type Fund = 'health' | 'pension' | 'severance';

/** La entidad como se imprime; null si la ficha todavía no la dice. */
function fundText(
  record: SocialSecurityRecord,
  kind: Fund,
  labels: ReadonlyMap<string, string>,
): string | null {
  const { status, entity } = record[kind];
  if (kind === 'health' && record.health.special_regime !== null) {
    return record.health.special_regime;
  }
  if (kind === 'pension' && record.pension.pensioner) return 'Pensionado(a)';
  if (status === 'not_applicable') return 'No aplica';
  return entity === null ? null : (labels.get(entity) ?? entity);
}

async function fundTexts(tx: TenantTransaction, record: SocialSecurityRecord | null) {
  const read = async (kind: Fund) =>
    record === null
      ? null
      : fundText(record, kind, await catalogLabels(tx, SOCIAL_SECURITY[kind].catalog));
  return {
    eps: await read('health'),
    pensiones: await read('pension'),
    cesantias: await read('severance'),
  };
}

export async function identityTexts(
  tx: TenantTransaction,
  employee: Pick<HrEmployee, 'partyId'>,
): Promise<{ readonly nombre: string | null; readonly documento: string | null }> {
  const person = (await candidateParties(tx, [employee.partyId])).get(employee.partyId);
  const name = [person?.firstName, person?.lastName].filter(Boolean).join(' ');
  const idNumber = person?.idNumber ?? null;
  return {
    nombre: name === '' ? null : name,
    documento: idNumber === null ? null : [person?.idType, idNumber].filter(Boolean).join(' '),
  };
}

const LABELS = {
  nombre: 'Nombre (Datos personales)',
  documento: 'Documento de identidad (Datos personales)',
  direccion: 'Dirección (Datos personales)',
  ciudad: 'Municipio de residencia (Datos personales)',
  correo: 'Correo personal (Datos personales)',
  telefono: 'Teléfono (Datos personales)',
  emergencia: 'Contacto de emergencia (Datos personales)',
  eps: 'EPS (Seguridad social)',
  pensiones: 'Fondo de pensiones (Seguridad social)',
  cesantias: 'Fondo de cesantías (Seguridad social)',
} as const;

/** El colaborador como lo pide el contrato y lo que aún falta en su ficha. */
export async function personTexts(
  tx: TenantTransaction,
  cipher: FieldCipher,
  employee: HrEmployee,
): Promise<PersonTexts> {
  const person = (await candidateParties(tx, [employee.partyId])).get(employee.partyId);
  const personal = readPersonal(cipher, employee);
  const { data: security } = await readSection(tx, cipher, employee, 'social_security');
  const emergency = personal.emergency_contact ?? null;
  const values: Record<keyof typeof LABELS, string | null> = {
    ...(await identityTexts(tx, employee)),
    direccion: personal.address ?? null,
    ciudad: placeName(personal.municipality_code ?? '') ?? null,
    correo: personal.personal_email ?? person?.email ?? null,
    telefono: personal.personal_phone ?? person?.phone ?? null,
    emergencia: emergency === null ? null : `${emergency.name}, ${emergency.phone}`,
    ...(await fundTexts(tx, security)),
  };
  const keys = Object.keys(LABELS) as (keyof typeof LABELS)[];
  return {
    texts: Object.fromEntries(keys.map((key) => [key, values[key] ?? ''])),
    missing: keys.filter((key) => values[key] === null).map((key) => LABELS[key]),
  };
}

/** La empresa y quien la representa: la persona de la Dirección elegida para firmar. */
export async function companyTexts(
  tx: TenantTransaction,
  signerId: string,
  at: Date,
): Promise<Texts> {
  const [company, signer] = await Promise.all([
    companyIdentity(tx),
    companySigner(tx, signerId, at),
  ]);
  return {
    empresa_nit: `NIT ${company.taxId}`,
    empresa_representante: signer.name,
    empresa_representante_documento: signer.document,
    empresa_correo: signer.email,
    ...signedOnTexts(bogotaToday(at)),
  };
}
