import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Put,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  downloadLinkResponseSchema,
  myWorkRulesSchema,
  saveWorkRulesSettingSchema,
  workRulesSettingSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { WorkRules } from '../application/work-rules.js';

class SettingResponse extends createZodDto(workRulesSettingSchema) {}
class SaveSettingBody extends createZodDto(saveWorkRulesSettingSchema) {}
class MyWorkRulesResponse extends createZodDto(myWorkRulesSchema) {}
class LinkResponse extends createZodDto(downloadLinkResponseSchema) {}

// Reglamento Interno de Trabajo (ajuste del 20/12/2026): Talento humano o la Dirección escogen el
// documento; todo colaborador interno lo lee en «Mi perfil» y confirma la lectura.

@ApiTags('Talento Humano')
@Controller('v1/hr/work-rules')
@ApiPermissionErrors()
@RequirePermission('hr.work_rules.manage')
export class WorkRulesController {
  constructor(@Inject(WorkRules) private readonly rules: WorkRules) {}

  @Get()
  @ApiOperation({ summary: 'Consultar cuál documento es el reglamento interno de trabajo' })
  @ZodResponse({ status: HttpStatus.OK, type: SettingResponse, description: 'Ajuste' })
  async setting(@CurrentPrincipal() principal: Principal): Promise<SettingResponse> {
    return this.rules.setting(principal);
  }

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiHeader({
    name: 'If-Match',
    required: false,
    description: 'Versión del ajuste; sin ella se crea por primera vez',
  })
  @ApiOperation({ summary: 'Escoger, por su código, el documento del reglamento interno' })
  async save(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('if-match') version: string | undefined,
    @Body() input: SaveSettingBody,
  ): Promise<void> {
    const target = version === undefined ? null : versionFromIfMatch(version);
    await this.rules.save(principal, meta, target, input);
  }
}

@ApiTags('Talento Humano')
@Controller('v1/hr/me/work-rules')
@ApiPermissionErrors()
@RequirePermission('hr.work_rules.read')
export class MyWorkRulesController {
  constructor(@Inject(WorkRules) private readonly rules: WorkRules) {}

  @Get()
  @ApiOperation({ summary: 'El reglamento interno de trabajo vigente y si ya lo leí' })
  @ZodResponse({ status: HttpStatus.OK, type: MyWorkRulesResponse, description: 'Reglamento' })
  async mine(@CurrentPrincipal() principal: Principal): Promise<MyWorkRulesResponse> {
    return this.rules.mine(principal);
  }

  @Post('download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Abrir el PDF del reglamento interno vigente' })
  @ZodResponse({ status: HttpStatus.OK, type: LinkResponse, description: 'Enlace temporal' })
  async download(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
  ): Promise<LinkResponse> {
    return this.rules.pdfLink(principal, meta);
  }

  @Post('actions/acknowledge')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Confirmar que leí el reglamento interno vigente' })
  async acknowledge(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.rules.acknowledge(principal, meta);
  }
}
