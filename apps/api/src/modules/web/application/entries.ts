import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  SITE_ERROR_CODES,
  SITE_IMAGE_TYPES,
  type Entry,
  type DownloadLinkResponse,
  type EntryKind,
  type ImageUploadRequest,
  type SaveEntry,
  type UploadLinkResponse,
} from '@arza/contracts';

import { Prisma, type WebEntry } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { AppError } from '../../../platform/errors/app-error.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks } from '../../doc/index.js';
import {
  CLIENT_COMPANIES,
  PROFILE_IMAGES,
  imageNotFound,
  type ClientCompanies,
  type ProfileImages,
  type StoredImage,
} from '../../iam/index.js';
import {
  ENTRY_TRANSITIONS,
  lacksClientAuthorization,
  visibleFrom,
  type EntryStep,
} from '../domain/entry-steps.js';
import { assertEntryContent, entryColumns, type EntryFiles } from './entry-content.js';
import { clientNames, entryView } from './entry-view.js';
import {
  recordWebChange,
  userRefs,
  webActorOf,
  webConflict,
  webInvalid,
  webNotFound,
  type Target,
  type WebActor,
} from './web-support.js';

// Proyectos y noticias del sitio (B49, E6): se redactan en borrador, los aprueba otra persona y se
// publican ya o en una fecha. Cada paso queda en la auditoría.

const EVENTS: Readonly<Record<EntryStep, string>> = {
  submit: 'submitted',
  reopen: 'reopened',
  approve: 'approved',
  reject: 'rejected',
  publish: 'published',
  withdraw: 'withdrawn',
};

function slugTaken(error: unknown): unknown {
  const taken = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  if (!taken) return error;
  return new AppError(
    HttpStatus.CONFLICT,
    SITE_ERROR_CODES.slugTaken,
    'Ya hay otro contenido con esa dirección.',
  );
}

async function findEntry(tx: TenantTransaction, id: string): Promise<WebEntry> {
  const row = await tx.webEntry.findFirst({ where: { id, deletedAt: null } });
  if (row === null) throw webNotFound('El contenido no existe.');
  return row;
}

/** Nadie aprueba lo que creó o editó (decisión 2) ni un proyecto sin autorización (decisión 3). */
function assertApprovable(row: WebEntry, principal: Principal): void {
  if (row.draftedBy === principal.userId || row.createdBy === principal.userId) {
    throw new AppError(
      HttpStatus.FORBIDDEN,
      SITE_ERROR_CODES.selfApproval,
      'Otra persona debe aprobar el contenido que usted redactó.',
    );
  }
  if (lacksClientAuthorization(row)) {
    throw webInvalid(
      'Falta la autorización del cliente: registre la fecha y el documento firmado.',
    );
  }
}

function stepData(step: EntryStep, actor: WebActor, publishAt: string | null) {
  const status = ENTRY_TRANSITIONS[step].to;
  if (step === 'approve') return { status, approvedBy: actor.userId, approvedAt: actor.at };
  if (step === 'publish') return { status, publishedAt: visibleFrom(publishAt, actor.at) };
  if (step === 'withdraw') return { status, withdrawnAt: actor.at };
  if (status !== 'draft') return { status };
  return { status, approvedBy: null, approvedAt: null, publishedAt: null, withdrawnAt: null };
}

async function record(
  tx: TenantTransaction,
  actor: WebActor,
  row: WebEntry,
  action: { readonly name: string; readonly event: string },
): Promise<void> {
  await recordWebChange(tx, actor, {
    action: `web.entry.${action.name}`,
    event: `web.entry.${action.event}`,
    entityType: 'web_entry',
    entityId: row.id,
    changes: {
      kind: row.kind,
      slug: row.slug,
      title: row.title,
      status: row.status,
      published_at: row.publishedAt?.toISOString() ?? null,
    },
  });
}

@Injectable()
export class Entries {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PROFILE_IMAGES) private readonly images: ProfileImages,
    @Inject(CLIENT_COMPANIES) private readonly clients: ClientCompanies,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async list(principal: Principal, kind: EntryKind): Promise<Entry[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.webEntry.findMany({
        where: { kind, deletedAt: null },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        take: 300,
      });
      const people = rows.flatMap((row) => [row.draftedBy, row.approvedBy]);
      const refs = await userRefs(tx, people);
      const names = await clientNames(tx, this.clients, rows);
      return rows.map((row) => entryView(row, refs, names));
    });
  }

  private files(): EntryFiles {
    return { images: this.images, clients: this.clients };
  }

  requestUpload(
    principal: Principal,
    meta: RequestMeta,
    input: ImageUploadRequest,
  ): Promise<UploadLinkResponse> {
    return this.images.requestUpload(principal, input, meta);
  }

  async image(principal: Principal, id: string): Promise<StoredImage> {
    return this.database.withTenant(principal, async (tx) => {
      const { imageFileId } = await findEntry(tx, id);
      const image =
        imageFileId === null ? null : await this.images.open(tx, imageFileId, SITE_IMAGE_TYPES);
      if (image === null) throw imageNotFound();
      return image;
    });
  }

  /** Enlace a la autorización firmada del cliente, para verificarla antes de aprobar. */
  async authorizationLink(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const { clientAuthorizationFileId: fileId } = await findEntry(tx, id);
      if (fileId === null) throw webNotFound('El contenido no tiene una autorización adjunta.');
      return this.links.issue(tx, principal, fileId, meta);
    });
  }

  async create(principal: Principal, meta: RequestMeta, input: SaveEntry): Promise<string> {
    const actor = webActorOf(principal, this.clock.now(), meta);
    try {
      return await this.database.withTenant(principal, async (tx) => {
        await assertEntryContent(tx, principal, this.files(), {
          input,
          before: null,
          now: actor.at,
        });
        const row = await tx.webEntry.create({
          data: {
            tenantId: actor.tenantId,
            kind: input.kind,
            draftedBy: principal.userId,
            ...entryColumns(input),
          },
        });
        await record(tx, actor, row, { name: 'create', event: 'created' });
        return row.id;
      });
    } catch (error) {
      throw slugTaken(error);
    }
  }

  /** Solo el borrador se edita; quien lo edita queda como su redactor. */
  async update(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    input: SaveEntry,
  ): Promise<void> {
    const actor = webActorOf(principal, this.clock.now(), meta);
    try {
      await this.database.withTenant(principal, async (tx) => {
        const before = await findEntry(tx, target.id);
        if (before.kind !== input.kind) throw webInvalid('La clase de contenido no se cambia.');
        if (before.status !== 'draft') throw webConflict('Solo se edita un contenido en borrador.');
        await assertEntryContent(tx, principal, this.files(), { input, before, now: actor.at });
        const { count } = await tx.webEntry.updateMany({
          where: { id: before.id, version: target.version, status: 'draft' },
          data: { draftedBy: principal.userId, ...entryColumns(input) },
        });
        if (count !== 1) throw versionConflict();
        const after = await findEntry(tx, before.id);
        await record(tx, actor, after, { name: 'update', event: 'updated' });
      });
    } catch (error) {
      throw slugTaken(error);
    }
  }

  /** Da un paso del ciclo con la versión que se vio. */
  async act(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    move: { readonly step: EntryStep; readonly publishAt: string | null },
  ): Promise<void> {
    const actor = webActorOf(principal, this.clock.now(), meta);
    const { step } = move;
    await this.database.withTenant(principal, async (tx) => {
      const row = await findEntry(tx, target.id);
      if (row.version !== target.version) throw versionConflict();
      const from: readonly string[] = ENTRY_TRANSITIONS[step].from;
      if (!from.includes(row.status)) {
        throw webConflict('El contenido ya no está en el estado que permite esta acción.');
      }
      if (step === 'approve') assertApprovable(row, principal);
      const { count } = await tx.webEntry.updateMany({
        where: { id: row.id, version: target.version },
        data: stepData(step, actor, move.publishAt),
      });
      if (count !== 1) throw versionConflict();
      const after = await findEntry(tx, row.id);
      await record(tx, actor, after, { name: step, event: EVENTS[step] });
    });
  }
}
