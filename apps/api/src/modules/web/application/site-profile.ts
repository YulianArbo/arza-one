import { Inject, Injectable } from '@nestjs/common';
import type { PublicSiteProfile, SaveSiteProfile, SiteProfile } from '@arza/contracts';

import { Prisma, type WebSiteProfile } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { CONFIG } from '../../../platform/config/config.module.js';
import type { Env } from '../../../platform/config/env-schema.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { companyIdentity, mainSiteAddress } from '../../core/index.js';
import { optionalRef, readSite, recordWebChange, userRefs, webActorOf } from './web-support.js';

// Datos de la empresa en el sitio público (vitrina inmersiva, E4, 12/2026). Quien administra el
// sitio edita el teléfono, WhatsApp, el correo, el horario y las redes; la razón social y el NIT
// vienen de la empresa y la dirección de su sede principal activa. Lo vacío no se muestra.

const EMPTY_SOCIAL = {
  facebook: null,
  instagram: null,
  x: null,
  linkedin: null,
  youtube: null,
  tiktok: null,
} as const;

function profileData(input: SaveSiteProfile) {
  return {
    phone: input.phone,
    whatsapp: input.whatsapp,
    email: input.email,
    hours: input.hours,
    ...input.social,
  };
}

/** Lo editable de la fila, o todo vacío si nunca se ha guardado. */
function editableView(row: WebSiteProfile | null) {
  if (row === null) {
    return { phone: null, whatsapp: null, email: null, hours: null, social: EMPTY_SOCIAL };
  }
  return {
    phone: row.phone,
    whatsapp: row.whatsapp,
    email: row.email,
    hours: row.hours,
    social: {
      facebook: row.facebook,
      instagram: row.instagram,
      x: row.x,
      linkedin: row.linkedin,
      youtube: row.youtube,
      tiktok: row.tiktok,
    },
  };
}

/** Lo que ve el visitante, en la empresa del contexto de la transacción. */
async function publicProfile(tx: TenantTransaction): Promise<PublicSiteProfile> {
  const [company, address, row] = await Promise.all([
    companyIdentity(tx),
    mainSiteAddress(tx),
    tx.webSiteProfile.findFirst({ where: { deletedAt: null } }),
  ]);
  return {
    legal_name: company.legalName,
    tax_id: company.taxId,
    address,
    ...editableView(row),
  };
}

const UNCONFIGURED: PublicSiteProfile = {
  legal_name: null,
  tax_id: null,
  address: null,
  phone: null,
  whatsapp: null,
  email: null,
  hours: null,
  social: EMPTY_SOCIAL,
};

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

@Injectable()
export class SiteProfiles {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CONFIG) private readonly config: Pick<Env, 'PUBLIC_SITE_TAX_ID'>,
  ) {}

  /** Para el visitante: sin empresa configurada, todo vacío (nada se muestra). */
  async forVisitor(): Promise<PublicSiteProfile> {
    return readSite(this.database, this.config, UNCONFIGURED, publicProfile);
  }

  async get(principal: Principal): Promise<SiteProfile> {
    return this.database.withTenant(principal, async (tx) => {
      const view = await publicProfile(tx);
      const row = await tx.webSiteProfile.findFirst({ where: { deletedAt: null } });
      const refs = await userRefs(tx, [row?.updatedBy ?? null]);
      return {
        ...view,
        updated_by: optionalRef(refs, row?.updatedBy ?? null),
        version: row?.version ?? null,
      };
    });
  }

  /**
   * Guarda los datos. Sin versión crea el registro (la primera vez); con versión lo actualiza si
   * nadie lo cambió entretanto.
   */
  async save(
    principal: Principal,
    meta: RequestMeta,
    version: number | null,
    input: SaveSiteProfile,
  ): Promise<void> {
    const actor = webActorOf(principal, this.clock.now(), meta);
    try {
      await this.database.withTenant(principal, async (tx) => {
        const id = await this.write(tx, actor.tenantId, version, input);
        await recordWebChange(tx, actor, {
          action: 'web.site_profile.update',
          event: 'web.profile.updated',
          entityType: 'web_site_profile',
          entityId: id,
          changes: profileData(input),
        });
      });
    } catch (error) {
      throw isUniqueViolation(error) ? versionConflict() : error;
    }
  }

  private async write(
    tx: TenantTransaction,
    tenantId: string,
    version: number | null,
    input: SaveSiteProfile,
  ): Promise<string> {
    if (version === null) {
      const row = await tx.webSiteProfile.create({ data: { tenantId, ...profileData(input) } });
      return row.id;
    }
    const current = await tx.webSiteProfile.findFirst({ where: { deletedAt: null } });
    if (current === null) throw versionConflict();
    const { count } = await tx.webSiteProfile.updateMany({
      where: { id: current.id, version, deletedAt: null },
      data: profileData(input),
    });
    if (count !== 1) throw versionConflict();
    return current.id;
  }
}
