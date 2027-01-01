import type { Principal } from '../../../platform/access/principal.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { attachedFiles, isAttachableFile } from '../../doc/index.js';
import { hrInvalid, lockKey } from './hr-support.js';

// Lo común de la cartelera, los cursos y las entidades (B53, paso 3).

export interface VersionedTarget {
  readonly id: string;
  readonly version: number;
}

const FILE_RULES = {
  image: { type: /^image\//u, message: 'El archivo debe ser una imagen.' },
  pdf: { type: /^application\/pdf$/u, message: 'El archivo debe ser un PDF.' },
  certificate: {
    type: /^(application\/pdf|image\/)/u,
    message: 'El certificado debe ser un PDF o una imagen.',
  },
  evidence: {
    type: /^(application\/pdf|image\/)/u,
    message: 'El soporte debe ser un PDF o una imagen.',
  },
  material: {
    type: /^(application\/(pdf|vnd\.openxmlformats)|image\/)/u,
    message: 'El material debe ser un PDF, una imagen, un Word o un Excel.',
  },
} as const;

/** Un archivo que subió la persona, ya revisado y del tipo que pide el registro. */
export async function assertOwnFile(
  tx: TenantTransaction,
  principal: Principal,
  fileId: string,
  rule: keyof typeof FILE_RULES,
): Promise<void> {
  if (!(await isAttachableFile(tx, principal, fileId))) {
    throw hrInvalid('El archivo adjunto no está disponible.');
  }
  const { type, message } = FILE_RULES[rule];
  const file = (await attachedFiles(tx, [fileId])).get(fileId);
  if (!type.test(file?.mime_type ?? '')) throw hrInvalid(message);
}

/** Quien toma, devuelve o cambia cupos de un curso o una actividad espera su turno. */
export async function lockSeats(tx: TenantTransaction, id: string): Promise<void> {
  await lockKey(tx, `hr.seats:${id}`);
}

/** Cupos que quedan; null si no hay límite. */
export function seatsLeft(row: {
  readonly seats: number | null;
  readonly takenSeats: number;
}): number | null {
  return row.seats === null ? null : Math.max(0, row.seats - row.takenSeats);
}
