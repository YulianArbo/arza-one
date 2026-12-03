import { Inject, Injectable } from '@nestjs/common';
import {
  SITE_IMAGE_TYPES,
  type EntryKind,
  type PublicEntry,
  type PublicEntryQuery,
  type PublicEntrySummary,
} from '@arza/contracts';

import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { CONFIG } from '../../../platform/config/config.module.js';
import type { Env } from '../../../platform/config/env-schema.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import {
  PROFILE_IMAGES,
  imageNotFound,
  type ProfileImages,
  type StoredImage,
} from '../../iam/index.js';
import { visibleEntries, visibleEntry, visibleImageFile } from './entry-view.js';
import { readSite, webNotFound } from './web-support.js';

// Proyectos y noticias que ve el visitante (B49, E6), sin sesión: solo los publicados de la empresa
// del sitio cuya fecha ya llegó. Lo programado, lo retirado y sus imágenes responden 404.

@Injectable()
export class EntriesPublic {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CONFIG) private readonly config: Pick<Env, 'PUBLIC_SITE_TAX_ID'>,
    @Inject(PROFILE_IMAGES) private readonly images: ProfileImages,
  ) {}

  list(query: PublicEntryQuery): Promise<PublicEntrySummary[]> {
    const now = this.clock.now();
    return readSite(this.database, this.config, [], (tx) => visibleEntries(tx, now, query));
  }

  async entry(kind: EntryKind, slug: string): Promise<PublicEntry> {
    const now = this.clock.now();
    const entry = await readSite(this.database, this.config, null, (tx) =>
      visibleEntry(tx, now, { kind, slug }),
    );
    if (entry === null) throw webNotFound('Este contenido no existe o ya no está publicado.');
    return entry;
  }

  async image(id: string): Promise<StoredImage> {
    const now = this.clock.now();
    const image = await readSite(this.database, this.config, null, async (tx) => {
      const fileId = await visibleImageFile(tx, now, id);
      return fileId === null ? null : this.images.open(tx, fileId, SITE_IMAGE_TYPES);
    });
    if (image === null) throw imageNotFound();
    return image;
  }
}
