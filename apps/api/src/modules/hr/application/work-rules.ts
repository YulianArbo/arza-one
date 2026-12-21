import { Inject, Injectable } from '@nestjs/common';
import type {
  DownloadLinkResponse,
  MyWorkRules,
  SaveWorkRulesSetting,
  WorkRulesSetting,
} from '@arza/contracts';

import { Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  AcknowledgementsUseCase,
  designatableByCode,
  designatedReading,
  VersionDownloadsUseCase,
} from '../../doc/index.js';
import { auditHr, hrNotFound, type HrActor } from './hr-support.js';

// Reglamento Interno de Trabajo en «Mi perfil» (ajuste del 20/12/2026). Talento humano o la
// Dirección escogen, por su código, cuál documento de la gestión documental es el reglamento; todo
// colaborador interno ve su versión vigente, abre el PDF y confirma que la leyó. La versión, el PDF
// y las confirmaciones siguen en el módulo documental: aquí solo se guarda cuál documento es.

const EMPTY: MyWorkRules = { document: null, version: null, acknowledged_at: null };

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function settingOf(tx: TenantTransaction) {
  return tx.hrWorkRulesSetting.findFirst({ where: { deletedAt: null } });
}

@Injectable()
export class WorkRules {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AcknowledgementsUseCase) private readonly readings: AcknowledgementsUseCase,
    @Inject(VersionDownloadsUseCase) private readonly downloads: VersionDownloadsUseCase,
  ) {}

  async setting(principal: Principal): Promise<WorkRulesSetting> {
    return this.database.withTenant(principal, async (tx) => {
      const row = await settingOf(tx);
      const reading =
        row === null ? null : await designatedReading(tx, row.documentId, principal.userId);
      return { document: reading?.document ?? null, version: row?.version ?? null };
    });
  }

  /** Sin versión crea el ajuste (la primera vez); con versión lo cambia si nadie lo cambió. */
  async save(
    principal: Principal,
    meta: RequestMeta,
    version: number | null,
    input: SaveWorkRulesSetting,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    try {
      await this.database.withTenant(principal, async (tx) => {
        const document = await designatableByCode(tx, input.code);
        const id = await this.write(tx, actor.tenantId, version, document.id);
        await auditHr(tx, actor, {
          action: 'hr.work_rules.update',
          entityType: 'hr_work_rules_setting',
          entityId: id,
          changes: { document_id: document.id, code: document.code },
        });
      });
    } catch (error) {
      throw isUniqueViolation(error) ? versionConflict() : error;
    }
  }

  async mine(principal: Principal): Promise<MyWorkRules> {
    return this.database.withTenant(principal, async (tx) => {
      const row = await settingOf(tx);
      const reading =
        row === null ? null : await designatedReading(tx, row.documentId, principal.userId);
      if (reading === null) return EMPTY;
      return {
        document: reading.document,
        version:
          reading.version === null
            ? null
            : {
                id: reading.version.id,
                label: reading.version.label,
                published_at: reading.version.publishedAt?.toISOString() ?? null,
                pdf_ready: reading.version.pdfReady,
              },
        acknowledged_at: reading.acknowledgedAt?.toISOString() ?? null,
      };
    });
  }

  async pdfLink(principal: Principal, meta: RequestMeta): Promise<DownloadLinkResponse> {
    return this.downloads.issueDesignatedLink(principal, await this.documentId(principal), meta);
  }

  async acknowledge(principal: Principal, meta: RequestMeta): Promise<void> {
    await this.readings.confirmDesignated(principal, await this.documentId(principal), meta);
  }

  private async documentId(principal: Principal): Promise<string> {
    const row = await this.database.withTenant(principal, settingOf);
    if (row === null)
      throw hrNotFound('Todavía no se ha escogido el reglamento interno de trabajo.');
    return row.documentId;
  }

  private async write(
    tx: TenantTransaction,
    tenantId: string,
    version: number | null,
    documentId: string,
  ): Promise<string> {
    if (version === null) {
      const row = await tx.hrWorkRulesSetting.create({ data: { tenantId, documentId } });
      return row.id;
    }
    const row = await settingOf(tx);
    if (row === null) throw versionConflict();
    const updated = await tx.hrWorkRulesSetting.updateMany({
      where: { id: row.id, version },
      data: { documentId },
    });
    if (updated.count !== 1) throw versionConflict();
    return row.id;
  }
}
