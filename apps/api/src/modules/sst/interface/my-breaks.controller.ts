import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  breakMaterialListResponseSchema,
  downloadLinkResponseSchema,
  myBreaksSchema,
  ownBreakAdjustmentResponseSchema,
  ownBreakSchema,
  recordBreakSchema,
  requestBreakAdjustmentSchema,
  startBreakSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { BreakAdjustments } from '../application/break-adjustments.js';
import { MyBreaks } from '../application/my-breaks.js';
import { SstSupportLinks } from '../application/support-links.js';

class SstMyBreaksResponse extends createZodDto(myBreaksSchema) {}
class SstBreakMaterialsResponse extends createZodDto(breakMaterialListResponseSchema) {}
class SstOwnBreakResponse extends createZodDto(ownBreakSchema) {}
class SstStartBreakBody extends createZodDto(startBreakSchema) {}
class SstRecordBreakBody extends createZodDto(recordBreakSchema) {}
class SstOwnAdjustmentResponse extends createZodDto(ownBreakAdjustmentResponseSchema) {}
class SstRequestAdjustmentBody extends createZodDto(requestBreakAdjustmentSchema) {}
class SstLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// Las pausas activas de cada colaborador (B53). La persona sale siempre de la sesión: ninguna ruta
// recibe de quién es la pausa ni a qué hora fue.

@ApiTags('Seguridad y salud en el trabajo')
@Controller('v1/sst')
@ApiPermissionErrors()
export class MyBreaksController {
  constructor(
    @Inject(MyBreaks) private readonly breaks: MyBreaks,
    @Inject(BreakAdjustments) private readonly adjustments: BreakAdjustments,
    @Inject(SstSupportLinks) private readonly supports: SstSupportLinks,
  ) {}

  @Get('me/breaks')
  @RequirePermission('sst.incident.report')
  @ApiOperation({ summary: 'Consultar sus pausas activas de hoy y su registro' })
  @ZodResponse({ status: HttpStatus.OK, type: SstMyBreaksResponse, description: 'Mis pausas' })
  async today(@CurrentPrincipal() principal: Principal): Promise<SstMyBreaksResponse> {
    return this.breaks.today(principal);
  }

  @Get('me/breaks/materials')
  @RequirePermission('sst.incident.report')
  @ApiOperation({ summary: 'Consultar las pausas publicadas' })
  @ZodResponse({ status: HttpStatus.OK, type: SstBreakMaterialsResponse, description: 'Material' })
  async materials(@CurrentPrincipal() principal: Principal): Promise<SstBreakMaterialsResponse> {
    return { data: await this.breaks.materials(principal) };
  }

  @Post('me/breaks/actions/start')
  @RequirePermission('sst.incident.report')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Empezar una pausa guiada; la hora la pone el servidor' })
  @ZodResponse({ status: HttpStatus.CREATED, type: SstOwnBreakResponse, description: 'Empezada' })
  async start(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: SstStartBreakBody,
  ): Promise<SstOwnBreakResponse> {
    return this.breaks.start(principal, meta, idempotencyKeyFrom(key), input.material_id);
  }

  @Post('me/breaks/actions/record')
  @RequirePermission('sst.incident.report')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Registrar una pausa que acaba de hacer' })
  @ZodResponse({ status: HttpStatus.CREATED, type: SstOwnBreakResponse, description: 'Registrada' })
  async record(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: SstRecordBreakBody,
  ): Promise<SstOwnBreakResponse> {
    return this.breaks.record(principal, meta, idempotencyKeyFrom(key), input);
  }

  @Post('me/breaks/:id/actions/pause')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.incident.report')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Detener el reloj de la pausa en curso' })
  @ZodResponse({ status: HttpStatus.OK, type: SstOwnBreakResponse, description: 'Detenida' })
  async pause(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<SstOwnBreakResponse> {
    return this.breaks.pause(principal, meta, { id, version: versionFromIfMatch(version) });
  }

  @Post('me/breaks/:id/actions/resume')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.incident.report')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Seguir con la pausa; lo detenido no suma' })
  @ZodResponse({ status: HttpStatus.OK, type: SstOwnBreakResponse, description: 'En curso' })
  async resume(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<SstOwnBreakResponse> {
    return this.breaks.resume(principal, meta, { id, version: versionFromIfMatch(version) });
  }

  @Post('me/breaks/:id/actions/finish')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.incident.report')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Terminar la pausa; el servidor calcula los minutos' })
  @ZodResponse({ status: HttpStatus.OK, type: SstOwnBreakResponse, description: 'Terminada' })
  async finish(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<SstOwnBreakResponse> {
    return this.breaks.finish(principal, meta, { id, version: versionFromIfMatch(version) });
  }

  @Get('me/breaks/adjustment')
  @RequirePermission('sst.incident.report')
  @ApiOperation({ summary: 'Consultar el ajuste de rutina que pidió' })
  @ZodResponse({ status: HttpStatus.OK, type: SstOwnAdjustmentResponse, description: 'Mi ajuste' })
  async adjustment(@CurrentPrincipal() principal: Principal): Promise<SstOwnAdjustmentResponse> {
    return { data: await this.adjustments.mine(principal) };
  }

  @Put('me/breaks/adjustment')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.incident.report')
  @ApiOperation({ summary: 'Pedir otra rutina: lo que prefiere evitar, sin motivo' })
  async requestAdjustment(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() input: SstRequestAdjustmentBody,
  ): Promise<void> {
    await this.adjustments.request(principal, meta, input.avoid);
  }

  @Delete('me/breaks/adjustment')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.incident.report')
  @ApiOperation({ summary: 'Retirar el ajuste pedido y borrar lo que escogió' })
  async withdrawAdjustment(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.adjustments.withdraw(principal, meta);
  }

  @Post('me/breaks/materials/:id/file/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.incident.report')
  @ApiOperation({ summary: 'Abrir el archivo de una pausa publicada' })
  @ZodResponse({ status: HttpStatus.OK, type: SstLinkResponse, description: 'Enlace temporal' })
  async file(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<SstLinkResponse> {
    return this.supports.breakMaterialFile(principal, meta, id, true);
  }
}
