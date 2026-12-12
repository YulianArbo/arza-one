import { Inject, Injectable } from '@nestjs/common';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { attachablePdfForSignature } from '../../doc/index.js';
import { latestContract } from './contract-access.js';
import { addSupport, closeCurrentSupport, ensureFileRow } from './employee-file-store.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, type HrActor } from './hr-support.js';

// PDF de un contrato registrado que no lo tenía (B51, decisión 24): Talento Humano lo adjunta en
// la ficha, queda como el documento del contrato y como el soporte recibido del ítem 13 de
// RE-GTH-002. Un contrato con PDF no se reemplaza por esta vía.

const CONTRACT_ITEM = 'signed_contract';

async function registeredWithoutPdf(tx: TenantTransaction, employeeId: string, version: number) {
  const owner = await tx.hrEmployee.findFirst({
    where: { id: employeeId, deletedAt: null },
    select: { id: true, origin: true, positionId: true },
  });
  if (owner === null) throw hrNotFound('El colaborador no existe.');
  const contract = await latestContract(tx, employeeId);
  if (contract?.status !== 'registered') {
    throw hrConflict('Solo se adjunta el PDF a un contrato registrado en la ficha.');
  }
  if (contract.documentId !== null) throw hrConflict('El contrato ya tiene su PDF.');
  if (contract.version !== version) throw versionConflict();
  return { owner, contract };
}

/** El PDF también es el soporte recibido del ítem 13 de la historia laboral. */
async function receiveSupport(
  tx: TenantTransaction,
  actor: HrActor,
  employeeId: string,
  fileId: string,
): Promise<void> {
  const target = { employeeId, item: CONTRACT_ITEM };
  await closeCurrentSupport(tx, actor, target, { state: 'replaced', reason: null });
  await addSupport(tx, actor, { ...target, fileId, source: 'hr', state: 'received' });
  await tx.hrFileChecklistItem.updateMany({
    where: { employeeId, item: CONTRACT_ITEM, deletedAt: null },
    data: {
      status: 'received',
      documentId: fileId,
      rejectionReason: null,
      reviewedBy: actor.userId,
      reviewedAt: actor.at,
    },
  });
}

@Injectable()
export class ContractDocument {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async attach(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly version: number },
    fileId: string,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const { owner, contract } = await registeredWithoutPdf(tx, target.employeeId, target.version);
      if ((await attachablePdfForSignature(tx, principal, fileId)) === null) {
        throw hrInvalid(
          'Adjunte el contrato en PDF, cargado por usted y revisado por el antivirus.',
        );
      }
      const updated = await tx.hrContract.updateMany({
        where: { id: contract.id, version: target.version, documentId: null },
        data: { documentId: fileId },
      });
      if (updated.count !== 1) throw versionConflict();
      await ensureFileRow(tx, actor.tenantId, owner, CONTRACT_ITEM);
      await receiveSupport(tx, actor, owner.id, fileId);
      await auditHr(tx, actor, {
        action: 'hr.contract.document_attach',
        entityType: 'hr_employee',
        entityId: owner.id,
        changes: { contract_id: contract.id, file_id: fileId },
      });
    });
  }
}
