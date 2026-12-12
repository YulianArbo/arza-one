import { SITE_IMAGE_TYPES, type SaveEntry } from '@arza/contracts';

import type { WebEntry } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, fromCalendarDate } from '../../core/index.js';
import { isAttachableFile } from '../../doc/index.js';
import { assertUsableImage, type ClientCompanies, type ProfileImages } from '../../iam/index.js';
import { webInvalid } from './web-support.js';

// Lo que se revisa antes de guardar un proyecto o una noticia (B49, E6): que la imagen y la
// autorización sean archivos propios ya revisados por el antivirus y que el cliente lo sea. Lo que
// el contenido ya tenía se conserva, aunque lo haya cargado otra persona.

export interface EntryFiles {
  readonly images: ProfileImages;
  readonly clients: ClientCompanies;
}

type Saved = Pick<WebEntry, 'imageFileId' | 'clientPartyId' | 'clientAuthorizationFileId'>;

async function assertImage(
  tx: TenantTransaction,
  principal: Principal,
  images: ProfileImages,
  fileId: string,
): Promise<void> {
  const state = await images.ownImageState(tx, principal, fileId, SITE_IMAGE_TYPES);
  if (state === 'invalid') {
    throw webInvalid('Use una imagen PNG, JPG o WebP que usted subió y que pasó el antivirus.');
  }
  assertUsableImage(state);
}

async function assertClient(
  tx: TenantTransaction,
  clients: ClientCompanies,
  partyId: string,
): Promise<void> {
  const company = await clients.describe(tx, partyId);
  if (company?.isClient !== true) throw webInvalid('Elija una empresa cliente activa.');
}

export async function assertEntryContent(
  tx: TenantTransaction,
  principal: Principal,
  files: EntryFiles,
  change: { readonly input: SaveEntry; readonly before: Saved | null; readonly now: Date },
): Promise<void> {
  const { input, before } = change;
  const { image_file_id: image, client_party_id: client } = input;
  const authorization = input.client_authorization_file_id;
  if (image !== null && image !== before?.imageFileId) {
    await assertImage(tx, principal, files.images, image);
  }
  if (client !== null && client !== before?.clientPartyId) {
    await assertClient(tx, files.clients, client);
  }
  if (authorization !== null && authorization !== before?.clientAuthorizationFileId) {
    if (!(await isAttachableFile(tx, principal, authorization))) {
      throw webInvalid('El documento de la autorización no está disponible.');
    }
  }
  if (input.client_authorized_on !== null && input.client_authorized_on > bogotaToday(change.now)) {
    throw webInvalid('La fecha de la autorización no puede ser futura.');
  }
}

type EntryColumns = Pick<
  WebEntry,
  | 'slug'
  | 'title'
  | 'summary'
  | 'body'
  | 'category'
  | 'sortOrder'
  | 'imageFileId'
  | 'imageAlt'
  | 'clientPartyId'
  | 'clientAuthorizedOn'
  | 'clientAuthorizationFileId'
>;

/** Columnas que se guardan; la clase de contenido no cambia después de crearlo. */
export function entryColumns(input: SaveEntry): EntryColumns {
  const project = input.client_party_id !== null;
  const on = project ? input.client_authorized_on : null;
  return {
    slug: input.slug,
    title: input.title,
    summary: input.summary,
    body: input.body,
    category: input.category,
    sortOrder: input.sort_order,
    imageFileId: input.image_file_id,
    imageAlt: input.image_file_id === null ? null : input.image_alt,
    clientPartyId: input.client_party_id,
    clientAuthorizedOn: on === null ? null : fromCalendarDate(on),
    clientAuthorizationFileId: project ? input.client_authorization_file_id : null,
  };
}
