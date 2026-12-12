import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { downloadLinkResponseSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import type { AppAbility } from '../../../platform/access/ability.js';
import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { PrivacySupportLinks } from '../application/support-links.js';

class PrivacyLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

/** Enlaces de cinco minutos a los soportes de cada registro; pedirlos queda en la auditoría. */
@ApiTags('Privacidad')
@Controller('v1')
@ApiPermissionErrors()
export class PrivacySupportLinksController {
  constructor(@Inject(PrivacySupportLinks) private readonly supports: PrivacySupportLinks) {}

  @Post('consents/:id/evidence/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('privacy.consent.read')
  @ApiOperation({ summary: 'Abrir el soporte de una autorización' })
  @ZodResponse({ status: HttpStatus.OK, type: PrivacyLinkResponse, description: 'Enlace temporal' })
  async consentEvidence(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<PrivacyLinkResponse> {
    return this.supports.consentEvidence({ principal, ability }, meta, id);
  }

  @Post('processors/:id/contract/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('privacy.processor.manage')
  @ApiOperation({ summary: 'Abrir el contrato de un encargado del tratamiento' })
  @ZodResponse({ status: HttpStatus.OK, type: PrivacyLinkResponse, description: 'Enlace temporal' })
  async processorContract(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<PrivacyLinkResponse> {
    return this.supports.processorContract(principal, meta, id);
  }
}
