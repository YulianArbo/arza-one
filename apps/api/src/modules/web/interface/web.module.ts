import { Global, Inject, Module } from '@nestjs/common';

import { DocModule } from '../../doc/index.js';
import { PLATFORM_TERMS_GATE } from '../../iam/index.js';
import { PersonalDataRegistry } from '../../privacy/index.js';
import { EntriesPublic } from '../application/entries-public.js';
import { Entries } from '../application/entries.js';
import { LegalTexts } from '../application/legal-texts.js';
import { Pages } from '../application/pages.js';
import { PLATFORM_TERMS_RECORDS, PlatformTerms } from '../application/platform-terms.js';
import { SiteForms } from '../application/site-forms.js';
import { SiteProfiles } from '../application/site-profile.js';
import { SITE_PERSONAL_DATA } from '../application/site-personal-data.js';
import { SitePublic } from '../application/site-public.js';
import { Submissions } from '../application/submissions.js';
import { EntriesPublicController } from './entries-public.controller.js';
import { EntriesController } from './entries.controller.js';
import { PlatformTermsController } from './platform-terms.controller.js';
import { SiteAdminController } from './site-admin.controller.js';
import {
  SiteProfileAdminController,
  SiteProfilePublicController,
} from './site-profile.controller.js';
import { SitePublicController } from './site-public.controller.js';

/**
 * Le presta a identidad la consulta de los términos de la plataforma pendientes (B41, decisión 3).
 * Es global porque identidad no importa el módulo del sitio.
 */
@Global()
@Module({
  providers: [{ provide: PLATFORM_TERMS_GATE, useValue: PLATFORM_TERMS_RECORDS }],
  exports: [PLATFORM_TERMS_GATE],
})
class PlatformTermsGateModule {}

// Sitio público, formularios, textos legales y cookies (M17, B41, ficha 17.18).

@Module({
  imports: [PlatformTermsGateModule, DocModule],
  controllers: [
    SitePublicController,
    SiteAdminController,
    SiteProfilePublicController,
    SiteProfileAdminController,
    PlatformTermsController,
    EntriesController,
    EntriesPublicController,
  ],
  providers: [
    Entries,
    EntriesPublic,
    Pages,
    LegalTexts,
    PlatformTerms,
    SiteForms,
    SiteProfiles,
    SitePublic,
    Submissions,
  ],
})
export class WebModule {
  /** Le presta a Privacidad lo que el sitio guarda de cada titular (B42). */
  constructor(@Inject(PersonalDataRegistry) registry: PersonalDataRegistry) {
    registry.register(SITE_PERSONAL_DATA);
  }
}
