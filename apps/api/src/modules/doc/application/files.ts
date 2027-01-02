import { Readable } from 'node:stream';

import { Inject, Injectable } from '@nestjs/common';
import {
  allowedFileTypeSchema,
  fileRejectionSchema,
  fileStatusSchema,
  type CreateUploadRequest,
  type DownloadLinkResponse,
  type FileView,
  type UploadLinkResponse,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';

import type { File, Prisma } from '../../../generated/prisma/client.js';
import { hasUnconditionalPermission, type AppAbility } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type {
  TenantContext,
  TenantTransaction,
} from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { JobQueue } from '../../../platform/queues/job-queue.js';
import { JOBS } from '../../../platform/queues/jobs.js';
import { PRIVATE_FORM_ENTITIES } from '../domain/private-forms.js';
import { isOfficeFile, linkIsValid } from '../domain/file-rules.js';
import { FileLinks, type FileLink } from '../infrastructure/file-links.js';
import { FileStorage } from '../infrastructure/file-storage.js';
import type { SourceDocument } from '../infrastructure/gotenberg-converter.js';
import {
  fileNotAvailable,
  fileNotFound,
  fileViewUnavailable,
  linkInvalid,
  uploadSizeMismatch,
  uploadTypeMismatch,
} from './file-messages.js';
import { FileLinkIssuer } from './file-link-issuer.js';

/** Contenido que llega por el enlace de subida, con las cabeceras que lo describen. */
export interface IncomingUpload {
  readonly body: Readable;
  readonly contentType: string | undefined;
  readonly contentLength: string | undefined;
}

export interface FileDownload {
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly content: Readable;
}

/** Convierte un Word o un Excel a PDF con Gotenberg. */
export type OfficeConverter = (source: SourceDocument) => Promise<Buffer>;
export const OFFICE_CONVERTER = Symbol('OFFICE_CONVERTER');

/** shortcut: la lista trae los 200 más recientes, sin páginas; páginas cuando haya expedientes. */
const LIST_LIMIT = 200;

function fileView(file: File): FileView {
  return {
    id: file.id,
    file_name: file.fileName,
    mime_type: allowedFileTypeSchema.parse(file.mimeType),
    size_bytes: file.sizeBytes,
    sha256: file.sha256,
    status: fileStatusSchema.parse(file.scanStatus),
    rejection: file.rejection === null ? null : fileRejectionSchema.parse(file.rejection),
    created_at: file.createdAt.toISOString(),
  };
}

/**
 * Cada persona ve aquí solo los archivos que subió. Leer documentos no abre los de otros registros
 * (contratos laborales, soportes, descargos): esos los entrega el módulo dueño con su propio permiso.
 */
function ownFiles(principal: Principal): Prisma.FileWhereInput {
  return {
    deletedAt: null,
    createdBy: principal.userId,
    recordPdfOf: { none: { entityType: { in: [...PRIVATE_FORM_ENTITIES] } } },
  };
}

/** Lo propio y, para quien administra las plantillas de salida, el Word de cada plantilla. */
function readableFiles(principal: Principal, ability: AppAbility): Prisma.FileWhereInput {
  const own = ownFiles(principal);
  if (!hasUnconditionalPermission(ability, 'doc.form_template.manage')) return own;
  return { OR: [own, { deletedAt: null, templateOf: { some: { deletedAt: null } } }] };
}

interface FileAudit {
  readonly tenantId: string;
  readonly userId: string;
  readonly at: Date;
  readonly meta: RequestMeta;
  readonly action: string;
  readonly fileId: string;
  readonly changes?: Prisma.InputJsonObject;
}

async function auditFile(tx: TenantTransaction, event: FileAudit): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: event.tenantId,
    occurredAt: event.at,
    actor: { kind: 'user', id: event.userId },
    action: event.action,
    entityType: 'doc_file',
    entityId: event.fileId,
    result: 'success',
    ...(event.changes === undefined ? {} : { changes: event.changes }),
    meta: event.meta,
  });
}

function contextOf(link: FileLink): TenantContext {
  return { tenantId: link.tenantId, userId: link.userId };
}

/**
 * Archivos (B14, numeral 13.2): carga en dos pasos por enlace temporal, estado del análisis y
 * descarga por enlace de cinco minutos tras verificar el permiso. Cada enlace emitido y cada
 * descarga quedan en la auditoría: es el registro de accesos.
 */
@Injectable()
export class FilesUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FileStorage) private readonly storage: FileStorage,
    @Inject(FileLinks) private readonly links: FileLinks,
    @Inject(JobQueue) private readonly queue: JobQueue,
    @Inject(FileLinkIssuer) private readonly issuer: FileLinkIssuer,
    @Inject(OFFICE_CONVERTER) private readonly convert: OfficeConverter,
  ) {}

  /** Registra el archivo «esperando el archivo» y entrega el enlace de subida (un solo uso). */
  async requestUpload(
    principal: Principal,
    input: CreateUploadRequest,
    meta: RequestMeta,
  ): Promise<UploadLinkResponse> {
    const id = uuidv7();
    return this.database.withTenant(principal, async (tx) => {
      await tx.file.create({
        data: {
          id,
          tenantId: principal.tenantId,
          storageKey: `${principal.tenantId}/${id}`,
          fileName: input.file_name,
          mimeType: input.mime_type,
          sizeBytes: input.size_bytes,
        },
      });
      const { file_name, mime_type, size_bytes } = input;
      const changes = { file_name, mime_type, size_bytes };
      await auditFile(tx, {
        ...principal,
        at: this.clock.now(),
        meta,
        action: 'doc.file.create',
        fileId: id,
        changes,
      });
      const link = await this.issuer.issue(principal, 'upload', id);
      return { id, upload_url: link.url, expires_at: link.expires_at };
    });
  }

  /**
   * Recibe el contenido por el enlace de subida, lo guarda y pide su análisis. El enlace se gasta
   * solo si todo salió bien: si algo falla, la persona puede reintentar con el mismo enlace.
   */
  async receiveUpload(token: string, upload: IncomingUpload, meta: RequestMeta): Promise<void> {
    const link = await this.validLink(token, 'upload');
    const file = await this.database.withTenant(contextOf(link), (tx) =>
      tx.file.findFirst({
        where: { id: link.fileId, scanStatus: 'pending_upload', deletedAt: null },
      }),
    );
    if (file === null) throw linkInvalid();
    if (upload.contentType !== file.mimeType) throw uploadTypeMismatch();
    if (Number(upload.contentLength) !== file.sizeBytes) throw uploadSizeMismatch();
    await this.storage.put(
      { key: file.storageKey, contentType: file.mimeType, sizeBytes: file.sizeBytes },
      upload.body,
    );
    await this.database.withTenant(contextOf(link), async (tx) => {
      const { count } = await tx.file.updateMany({
        where: { id: file.id, scanStatus: 'pending_upload' },
        data: { scanStatus: 'scanning' },
      });
      if (count === 0) throw linkInvalid();
      await auditFile(tx, {
        tenantId: link.tenantId,
        userId: link.userId,
        at: this.clock.now(),
        meta,
        action: 'doc.file.upload',
        fileId: file.id,
      });
      // Dentro de la transacción: si la cola no responde, nada cambia y se puede reintentar.
      await this.queue.add(JOBS.fileScan, {
        tenantId: link.tenantId,
        userId: link.userId,
        correlationId: meta.correlationId ?? uuidv7(),
        fileId: file.id,
      });
    });
    await this.links.consume(token);
  }

  async list(principal: Principal): Promise<FileView[]> {
    const files = await this.database.withTenant(principal, (tx) =>
      tx.file.findMany({
        where: ownFiles(principal),
        orderBy: { createdAt: 'desc' },
        take: LIST_LIMIT,
      }),
    );
    return files.map(fileView);
  }

  async get(principal: Principal, ability: AppAbility, id: string): Promise<FileView> {
    return fileView(
      await this.database.withTenant(principal, (tx) => this.find(tx, principal, ability, id)),
    );
  }

  /** Enlace de descarga de cinco minutos, solo de un archivo disponible que la persona puede ver. */
  async issueDownloadLink(
    principal: Principal,
    ability: AppAbility,
    id: string,
    meta: RequestMeta,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const file = await this.find(tx, principal, ability, id);
      if (file.scanStatus !== 'available') throw fileNotAvailable();
      const link = await this.issuer.issue(principal, 'download', file.id);
      await auditFile(tx, {
        ...principal,
        at: this.clock.now(),
        meta,
        action: 'doc.file.download_link',
        fileId: file.id,
        changes: { expires_at: link.expires_at },
      });
      return link;
    });
  }

  /** Entrega el contenido por el enlace de descarga y deja la descarga en la auditoría. */
  async download(token: string, meta: RequestMeta): Promise<FileDownload> {
    return this.original(await this.linkedFile(token, 'doc.file.download', meta));
  }

  /**
   * Entrega el contenido para verlo en el navegador y lo deja en la auditoría (B54, ADR-031). Word
   * y Excel salen como copia en PDF, que no se guarda.
   */
  async view(token: string, meta: RequestMeta): Promise<FileDownload> {
    const file = await this.linkedFile(token, 'doc.file.view', meta);
    return isOfficeFile(file.mimeType) ? this.pdfCopy(file) : this.original(file);
  }

  private async original(file: File): Promise<FileDownload> {
    return {
      fileName: file.fileName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      content: await this.storage.stream(file.storageKey),
    };
  }

  private async pdfCopy(file: File): Promise<FileDownload> {
    const { fileName, mimeType } = file;
    const content = await this.storage.read(file.storageKey);
    const pdf = await this.convert({ fileName, mimeType, content }).catch((): never => {
      throw fileViewUnavailable();
    });
    return {
      fileName: fileName.replace(/\.[^.]+$/u, '.pdf'),
      mimeType: 'application/pdf',
      sizeBytes: pdf.length,
      content: Readable.from([pdf]),
    };
  }

  /** El archivo disponible de un enlace vigente, con su entrega ya en la auditoría. */
  private async linkedFile(token: string, action: string, meta: RequestMeta): Promise<File> {
    const link = await this.validLink(token, 'download');
    return this.database.withTenant(contextOf(link), async (tx) => {
      const found = await tx.file.findFirst({
        where: { id: link.fileId, scanStatus: 'available', deletedAt: null },
      });
      if (found === null) throw linkInvalid();
      await auditFile(tx, {
        tenantId: link.tenantId,
        userId: link.userId,
        at: this.clock.now(),
        meta,
        action,
        fileId: found.id,
      });
      return found;
    });
  }

  private async validLink(token: string, purpose: FileLink['purpose']): Promise<FileLink> {
    const link = await this.links.find(token);
    if (link?.purpose !== purpose || !linkIsValid(new Date(link.expiresAt), this.clock.now())) {
      throw linkInvalid();
    }
    return link;
  }

  private async find(
    tx: TenantTransaction,
    principal: Principal,
    ability: AppAbility,
    id: string,
  ): Promise<File> {
    const file = await tx.file.findFirst({ where: { id, ...readableFiles(principal, ability) } });
    if (file === null) throw fileNotFound();
    return file;
  }
}
