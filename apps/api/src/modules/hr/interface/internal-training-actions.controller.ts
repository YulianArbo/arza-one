import {
  Body,
  Controller,
  Delete,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  addTrainingMaterialSchema,
  cancelTrainingSchema,
  downloadLinkResponseSchema,
  hrCreatedResponseSchema,
  recordSessionAttendanceSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import type { AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { InternalTrainingActions } from '../application/internal-training-actions.js';
import { InternalTrainingMaterials } from '../application/internal-training-materials.js';

class HrAddTrainingMaterialBody extends createZodDto(addTrainingMaterialSchema) {}
class HrTrainingMaterialCreated extends createZodDto(hrCreatedResponseSchema) {}
class HrTrainingLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
class HrSessionAttendanceBody extends createZodDto(recordSessionAttendanceSchema) {}
class HrCancelInternalTrainingBody extends createZodDto(cancelTrainingSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión de la capacitación' };

// Material y recorrido de una capacitación interna (B53): la cambia quien la cargó; Talento humano
// la consulta y puede cerrarla.

@ApiTags('Talento Humano')
@Controller('v1/hr/internal-trainings')
@ApiPermissionErrors()
export class InternalTrainingActionsController {
  constructor(
    @Inject(InternalTrainingMaterials) private readonly materials: InternalTrainingMaterials,
    @Inject(InternalTrainingActions) private readonly actions: InternalTrainingActions,
  ) {}

  @Post(':id/materials')
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Agregar un archivo o un enlace al material' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: HrTrainingMaterialCreated,
    description: 'Material agregado',
  })
  async addMaterial(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrAddTrainingMaterialBody,
  ): Promise<HrTrainingMaterialCreated> {
    const target = { id, version: versionFromIfMatch(version) };
    return { id: await this.materials.add({ principal, ability }, meta, target, input) };
  }

  @Delete(':id/materials/:materialId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Quitar un material' })
  async removeMaterial(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('materialId', UUID) materialId: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.materials.remove({ principal, ability }, meta, target, materialId);
  }

  @Post(':id/materials/:materialId/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Abrir un archivo del material' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingLinkResponse,
    description: 'Enlace temporal',
  })
  async materialLink(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('materialId', UUID) materialId: string,
  ): Promise<HrTrainingLinkResponse> {
    return this.materials.materialLink({ principal, ability }, meta, id, materialId);
  }

  @Post(':id/evidence/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Abrir el soporte de la sesión' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingLinkResponse,
    description: 'Enlace temporal',
  })
  async evidenceLink(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrTrainingLinkResponse> {
    return this.materials.evidenceLink({ principal, ability }, meta, id);
  }

  @Post(':id/actions/publish')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Publicar una capacitación; exige material y cinco preguntas' })
  async publish(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    await this.actions.publish({ principal, ability }, meta, {
      id,
      version: versionFromIfMatch(version),
    });
  }

  @Post(':id/actions/remind')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Recordar a quienes faltan; una vez al día' })
  async remind(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    await this.actions.remind({ principal, ability }, meta, {
      id,
      version: versionFromIfMatch(version),
    });
  }

  @Post(':id/actions/attendance')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Registrar la asistencia de la sesión con su soporte' })
  async attendance(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrSessionAttendanceBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.actions.attendance({ principal, ability }, meta, target, input);
  }

  @Post(':id/actions/close')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cerrar una capacitación; también Talento humano' })
  async close(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    await this.actions.close({ principal, ability }, meta, {
      id,
      version: versionFromIfMatch(version),
    });
  }

  @Post(':id/actions/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cancelar una capacitación con su motivo' })
  async cancel(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrCancelInternalTrainingBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.actions.cancel({ principal, ability }, meta, target, input.reason);
  }
}
