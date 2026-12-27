import { Inject, Injectable } from '@nestjs/common';
import type {
  ContractAmendment,
  ContractAmendmentCreated,
  DownloadLinkResponse,
  PrepareContractAmendment,
} from '@arza/contracts';

import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { cancelEmploymentSignature, signEmploymentAsCompany } from '../../contract/index.js';
import { AttachedFileLinks, systemFormPdf } from '../../doc/index.js';
import { prepareAmendment } from './amendment-preparation.js';
import {
  OWN_AMENDMENTS,
  amendmentSignature,
  amendmentView,
  managesAmendment,
  viewContext,
  visibleAmendment,
  visibleEmployee,
} from './amendment-records.js';
import { sendReviewedAmendment } from './amendment-send.js';
import { notFound, type Viewer } from './contract-access.js';
import { draftStatus } from './contract-terms-store.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, type HrActor } from './hr-support.js';

// Prórrogas y otrosíes del contrato laboral (B51, E4.2, decisiones 20 a 22 y 28 a 32).

const CANCELLABLE: readonly string[] = ['preparing', 'in_signature'];

interface Target {
  readonly employeeId: string;
  readonly id: string;
}

@Injectable()
export class ContractAmendments {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
  ) {}

  private actor(principal: Principal, meta: RequestMeta): HrActor {
    return { tenantId: principal.tenantId, userId: principal.userId, at: this.clock.now(), meta };
  }

  /** Talento Humano ve todas; el colaborador, solo las suyas ya firmadas (decisión 30). */
  async list(viewer: Viewer, employeeId: string): Promise<ContractAmendment[]> {
    const broad = hasUnconditionalPermission(viewer.ability, 'hr.employee.read');
    return this.database.withTenant(viewer.principal, async (tx) => {
      const employee = await visibleEmployee(tx, viewer, employeeId);
      const rows = await tx.hrContractAmendment.findMany({
        where: {
          employeeId: employee.id,
          deletedAt: null,
          ...(broad ? {} : { status: { in: [...OWN_AMENDMENTS] } }),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      const context = await viewContext(tx, viewer, rows);
      const views: ContractAmendment[] = [];
      for (const row of rows) {
        const draft = row.status === 'preparing' ? await draftStatus(tx, row.formRecordId) : null;
        views.push(amendmentView(context, row, await amendmentSignature(tx, row), draft));
      }
      return views;
    });
  }

  async prepare(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly key: string },
    input: PrepareContractAmendment,
  ): Promise<ContractAmendmentCreated> {
    const actor = this.actor(principal, meta);
    return this.database.withTenant(principal, (tx) =>
      prepareAmendment(tx, { principal, actor, cipher: this.cipher }, target, input),
    );
  }

  /** Envía a firma el otrosí generado con el formato oficial, ya revisado (B52, etapa 4). */
  async send(
    principal: Principal,
    meta: RequestMeta,
    target: Target & { readonly version: number },
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, (tx) => sendReviewedAmendment(tx, actor, target));
  }

  /** Firma por la empresa: solo la persona de la Dirección elegida, con verificación reciente. */
  async sign(
    principal: Principal,
    meta: RequestMeta,
    target: Target & { readonly accepted: boolean },
  ): Promise<void> {
    if (!target.accepted)
      throw hrInvalid('Debe aceptar la declaración de firma de la modificación.');
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const row = await tx.hrContractAmendment.findFirst({
        where: {
          id: target.id,
          employeeId: target.employeeId,
          companySignerId: principal.userId,
          status: 'in_signature',
          deletedAt: null,
        },
      });
      if (row?.envelopeId === null || row?.envelopeId === undefined) {
        throw hrNotFound('La modificación del contrato no está disponible para su firma.');
      }
      await signEmploymentAsCompany(tx, actor, principal, {
        amendmentId: row.id,
        envelopeId: row.envelopeId,
      });
    });
  }

  /** Anula la que se prepara o sigue en firma; una modificación ya firmada no se anula. */
  async cancel(
    principal: Principal,
    meta: RequestMeta,
    target: Target & { readonly version: number },
    reason: string,
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const row = await tx.hrContractAmendment.findFirst({
        where: { id: target.id, employeeId: target.employeeId, deletedAt: null },
      });
      if (row === null) throw hrNotFound('La modificación del contrato no existe.');
      if (row.version !== target.version) throw versionConflict();
      if (!CANCELLABLE.includes(row.status)) {
        throw hrConflict('Solo se anula una modificación en preparación o que sigue en firma.');
      }
      if (row.envelopeId !== null) {
        const envelope = { amendmentId: row.id, envelopeId: row.envelopeId };
        await cancelEmploymentSignature(tx, actor, { ...envelope, reason });
      }
      const { count } = await tx.hrContractAmendment.updateMany({
        where: { id: row.id, version: target.version, status: row.status },
        data: { status: 'cancelled', closedReason: reason },
      });
      if (count !== 1) throw versionConflict();
      await auditHr(tx, actor, {
        action: 'hr.contract.amendment_cancel',
        entityType: 'hr_contract_amendment',
        entityId: row.id,
        changes: { status: { from: row.status, to: 'cancelled' }, reason },
      });
    });
  }

  /** El PDF: firmado si ya lo está; el original en firma; el generado mientras se prepara. */
  async documentLink(
    viewer: Viewer,
    meta: RequestMeta,
    target: Target,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const row = await visibleAmendment(tx, viewer, target);
      const signature = await amendmentSignature(tx, row);
      const signed = row.signedFileId ?? signature?.signedFileId ?? row.documentId;
      const draft =
        signed === null && row.formRecordId !== null
          ? await systemFormPdf(tx, row.formRecordId)
          : null;
      const fileId = signed ?? draft?.fileId ?? null;
      if (fileId === null) throw notFound();
      return this.links.issue(tx, viewer.principal, fileId, meta);
    });
  }

  /** Certificado de evidencias: Talento Humano y quien firmó por la empresa (decisión 30). */
  async evidenceLink(
    viewer: Viewer,
    meta: RequestMeta,
    target: Target,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const row = await visibleAmendment(tx, viewer, target);
      if (!managesAmendment(viewer, row)) throw permissionDenied();
      const evidence = (await amendmentSignature(tx, row))?.evidenceFileId ?? null;
      if (evidence === null) throw notFound();
      return this.links.issue(tx, viewer.principal, evidence, meta);
    });
  }
}
