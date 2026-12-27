import { HttpStatus } from '@nestjs/common';
import { HR_ERROR_CODES } from '@arza/contracts';

import type { HrContract } from '../../../generated/prisma/client.js';
import { hasUnconditionalPermission, type AppAbility } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { AppError } from '../../../platform/errors/app-error.js';
import { systemFormPdf } from '../../doc/index.js';
import { hrConflict } from './hr-support.js';
import { OWN_CONTRACTS } from './registration-records.js';

// Quién ve la ficha laboral y quién descarga los documentos del contrato (B36 y B51).

export interface Viewer {
  readonly principal: Principal;
  readonly ability: AppAbility;
}

/** Talento Humano ve todas las fichas; cualquier otra persona, solo la suya. */
export function scope(viewer: Viewer): {
  readonly tenantId: string;
  readonly deletedAt: null;
  readonly userId?: string;
} {
  return {
    tenantId: viewer.principal.tenantId,
    deletedAt: null,
    ...(hasUnconditionalPermission(viewer.ability, 'hr.employee.read')
      ? {}
      : { userId: viewer.principal.userId }),
  };
}

export function notFound(): AppError {
  return new AppError(
    HttpStatus.NOT_FOUND,
    HR_ERROR_CODES.recordNotFound,
    'El registro laboral no está disponible.',
  );
}

/** El PDF ya generado del formato oficial, listo para enviarlo a firma. */
export async function generatedPdf(
  tx: TenantTransaction,
  formRecordId: string | null,
  problem: string,
): Promise<{ readonly id: string; readonly sha256: string }> {
  const pdf = formRecordId === null ? null : await systemFormPdf(tx, formRecordId);
  const id = pdf?.fileId ?? null;
  const sha256 = pdf?.sha256 ?? null;
  if (id === null || sha256 === null) throw hrConflict(problem);
  return { id, sha256 };
}

/** Contrato vigente del colaborador, si lo tiene. */
export async function latestContract(
  tx: TenantTransaction,
  employeeId: string,
): Promise<HrContract | null> {
  return tx.hrContract.findFirst({
    where: { employeeId, deletedAt: null },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  });
}

/** Talento Humano o la persona de la Dirección que firma este contrato por la empresa. */
export function managesContract(viewer: Viewer, contract: HrContract): boolean {
  return (
    hasUnconditionalPermission(viewer.ability, 'hr.file.read') ||
    (hasUnconditionalPermission(viewer.ability, 'hr.salary.read') &&
      contract.companySignerId === viewer.principal.userId)
  );
}

/**
 * Contrato descargable, con la verificación de permisos del expediente. El contrato firmado lo
 * descarga también el propio colaborador (B36, decisión 11); el certificado de evidencias, no:
 * le llega su copia por correo (B51, decisión 26).
 */
export async function downloadableContract(
  tx: TenantTransaction,
  viewer: Viewer,
  id: string,
  options: { readonly ownerToo: boolean },
): Promise<{ readonly contract: HrContract; readonly envelopeId: string | null }> {
  const employee = await tx.hrEmployee.findFirst({
    where: { ...scope(viewer), id },
    select: { id: true, userId: true },
  });
  if (employee === null) throw notFound();
  const contract = await latestContract(tx, id);
  if (contract === null) throw notFound();
  const envelopeId = contract.envelopeId;
  const withoutEnvelope = ['registered', 'preparing'].includes(contract.status);
  if (envelopeId === null && !withoutEnvelope) throw notFound();
  const own =
    options.ownerToo &&
    employee.userId === viewer.principal.userId &&
    OWN_CONTRACTS.has(contract.status);
  if (!own && !managesContract(viewer, contract)) throw permissionDenied();
  return { contract, envelopeId };
}
