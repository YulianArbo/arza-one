import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Inject, Put } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { publicSiteProfileSchema, saveSiteProfileSchema, siteProfileSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public, RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import {
  ApiCommonErrors,
  ApiPermissionErrors,
} from '../../../platform/openapi/api-common-errors.js';
import { SiteProfiles } from '../application/site-profile.js';

class SitePublicProfileResponse extends createZodDto(publicSiteProfileSchema) {}
class SiteProfileResponse extends createZodDto(siteProfileSchema) {}
class SiteProfileBody extends createZodDto(saveSiteProfileSchema) {}

const READ_THROTTLE = { default: { limit: 120, ttl: 60_000 } };

// Datos de la empresa en el sitio público (vitrina inmersiva, E4, 12/2026): el visitante los lee sin
// sesión; quien administra el sitio los edita con bloqueo optimista.

@ApiTags('Sitio público')
@Controller('v1/public')
@Public()
@ApiCommonErrors()
export class SiteProfilePublicController {
  constructor(@Inject(SiteProfiles) private readonly profiles: SiteProfiles) {}

  @Get('profile')
  @Throttle(READ_THROTTLE)
  @ApiOperation({ summary: 'Datos de contacto de la empresa del sitio; lo vacío llega en null' })
  @ZodResponse({ status: HttpStatus.OK, type: SitePublicProfileResponse, description: 'Datos' })
  async profile(): Promise<SitePublicProfileResponse> {
    return this.profiles.forVisitor();
  }
}

@ApiTags('Sitio web')
@Controller('v1/site')
@ApiPermissionErrors()
export class SiteProfileAdminController {
  constructor(@Inject(SiteProfiles) private readonly profiles: SiteProfiles) {}

  @Get('profile')
  @RequirePermission('web.page.manage')
  @ApiOperation({ summary: 'Datos de la empresa en el sitio, con lo que viene de la empresa' })
  @ZodResponse({ status: HttpStatus.OK, type: SiteProfileResponse, description: 'Datos' })
  async get(@CurrentPrincipal() principal: Principal): Promise<SiteProfileResponse> {
    return this.profiles.get(principal);
  }

  @Put('profile')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('web.page.manage')
  @ApiHeader({
    name: 'If-Match',
    required: false,
    description: 'Versión del registro; sin ella se crea por primera vez',
  })
  @ApiOperation({ summary: 'Guardar teléfono, WhatsApp, correo, horario y redes del sitio' })
  async save(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('if-match') version: string | undefined,
    @Body() input: SiteProfileBody,
  ): Promise<void> {
    const target = version === undefined ? null : versionFromIfMatch(version);
    await this.profiles.save(principal, meta, target, input);
  }
}
