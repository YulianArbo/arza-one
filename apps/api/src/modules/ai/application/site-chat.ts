import { Inject, Injectable } from '@nestjs/common';
import { SITE_CONTENT_KINDS, type AiAnswer, type SiteAnswer } from '@arza/contracts';
import type { Redis } from 'ioredis';

import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { CONFIG } from '../../../platform/config/config.module.js';
import type { Env } from '../../../platform/config/env-schema.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { AppError } from '../../../platform/errors/app-error.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { VALKEY } from '../../../platform/valkey/valkey.module.js';
import { siteContentFor, siteTenantId, type SiteContent } from '../../web/index.js';
import type { PreparedSource } from '../domain/minimize.js';
import { reserveVisitorUse } from '../infrastructure/site-visitor-quota.js';
import { AiGateway } from './gateway.js';

// Chat público del sitio (B49, E7): busca en lo publicado y, solo si el Oficial de datos activó el
// uso, la IA redacta la respuesta con ese mismo contenido (decisiones 3 y 4). Apagada, sin cupo o
// con el proveedor caído, el visitante recibe igual lo que encontró la búsqueda.

/**
 * Respuestas con IA al día por visitante (hallazgo C1 de la revisión del 13/12/2026). Se cuenta
 * antes del cupo de la empresa, para que un solo visitante no lo agote.
 */
const VISITOR_DAILY_LIMIT = 20;

const REFERENCE = /\s*\[F\d+\]/gu;

function sourceOf(content: SiteContent): PreparedSource {
  return {
    kind: 'site',
    id: content.id,
    code: SITE_CONTENT_KINDS[content.kind],
    title: content.title,
    classification: 'public',
    body: `${content.summary}\n\n${content.body}`,
  };
}

@Injectable()
export class SiteChat {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CONFIG) private readonly config: Pick<Env, 'PUBLIC_SITE_TAX_ID'>,
    @Inject(AiGateway) private readonly gateway: AiGateway,
    @Inject(VALKEY) private readonly valkey: Redis,
  ) {}

  async ask(question: string, meta: RequestMeta): Promise<SiteAnswer> {
    const tenantId = await siteTenantId(this.database, this.config);
    if (tenantId === null) return { text: null, rehearsal: false, results: [] };
    const found = await this.database.withTenant({ tenantId, userId: null }, (tx) =>
      siteContentFor(tx, this.clock.now(), question),
    );
    const proposal =
      found.length === 0 ? null : await this.propose(tenantId, meta, question, found);
    const cited = new Set(proposal?.sources.map((source) => source.id));
    return {
      text: proposal?.text?.replace(REFERENCE, '') ?? null,
      rehearsal: proposal?.rehearsal ?? false,
      results: found
        .filter(({ id }) => proposal === null || cited.has(id))
        .map(({ id, kind, slug, title, summary }) => ({ id, kind, slug, title, summary })),
    };
  }

  /**
   * La respuesta redactada, o null si la IA no puede participar. La dirección del visitante nunca
   * llega al modelo; solo su huella cuenta el tope diario por visitante.
   */
  private async propose(
    tenantId: string,
    meta: RequestMeta,
    question: string,
    found: readonly SiteContent[],
  ): Promise<AiAnswer | null> {
    if (!(await this.visitorMayUseAi(tenantId, meta))) return null;
    const visitor = { principal: { tenantId, userId: null } };
    try {
      const admission = await this.gateway.admit(visitor, 'site_answer');
      const answer = await this.gateway.complete(visitor, { ...meta, ip: null }, admission, {
        useCase: 'site_answer',
        target: null,
        question,
        sources: found.map(sourceOf),
        alwaysCited: false,
      });
      return answer.outcome === 'answered' ? answer : null;
    } catch (error) {
      if (error instanceof AppError) return null;
      throw error;
    }
  }

  /** Con el proveedor configurado, reserva un uso del visitante; sin proveedor no cuenta nada. */
  private async visitorMayUseAi(tenantId: string, meta: RequestMeta): Promise<boolean> {
    if (this.gateway.modelInUse === null) return false;
    return reserveVisitorUse(this.valkey, {
      tenantId,
      ip: meta.ip,
      now: this.clock.now(),
      limit: VISITOR_DAILY_LIMIT,
    });
  }
}
