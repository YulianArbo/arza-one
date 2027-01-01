import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  hrCreatedResponseSchema,
  internalTrainingDetailSchema,
  internalTrainingListResponseSchema,
  saveInternalTrainingSchema,
  trainingAreasResponseSchema,
  trainingAudienceOptionsSchema,
  trainingPeopleResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import type { AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { InternalTrainingFollowUp } from '../application/internal-training-follow-up.js';
import { InternalTrainings } from '../application/internal-trainings.js';

class HrInternalTrainingsResponse extends createZodDto(internalTrainingListResponseSchema) {}
class HrInternalTrainingResponse extends createZodDto(internalTrainingDetailSchema) {}
class HrTrainingAudienceResponse extends createZodDto(trainingAudienceOptionsSchema) {}
class HrTrainingPeopleResponse extends createZodDto(trainingPeopleResponseSchema) {}
class HrTrainingAreasResponse extends createZodDto(trainingAreasResponseSchema) {}
class HrSaveInternalTrainingBody extends createZodDto(saveInternalTrainingSchema) {}
class HrInternalTrainingCreated extends createZodDto(hrCreatedResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// Capacitaciones internas (B53): las carga un jefe para su línea, sin permiso especial, o quien
// tiene el permiso de toda la compañía. El caso de uso revisa el organigrama en cada petición.

@ApiTags('Talento Humano')
@Controller('v1/hr/internal-trainings')
@ApiPermissionErrors()
export class InternalTrainingsController {
  constructor(
    @Inject(InternalTrainings) private readonly trainings: InternalTrainings,
    @Inject(InternalTrainingFollowUp) private readonly followUp: InternalTrainingFollowUp,
  ) {}

  @Get()
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar las capacitaciones que cargó; Talento humano, todas' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrInternalTrainingsResponse,
    description: 'Capacitaciones',
  })
  async list(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
  ): Promise<HrInternalTrainingsResponse> {
    return { data: await this.trainings.list({ principal, ability }) };
  }

  @Get('audience')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar a quién le puede cargar y a cuántas personas llega' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingAudienceResponse,
    description: 'Alcance según el organigrama',
  })
  async audience(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
  ): Promise<HrTrainingAudienceResponse> {
    return this.trainings.options({ principal, ability });
  }

  @Get('people')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar el avance de cada persona de su línea' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingPeopleResponse,
    description: 'Avance por persona',
  })
  async people(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
  ): Promise<HrTrainingPeopleResponse> {
    return { data: await this.followUp.people({ principal, ability }) };
  }

  @Get('areas')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar el avance por área de lo que va a toda la compañía' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingAreasResponse,
    description: 'Avance por área',
  })
  async areas(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
  ): Promise<HrTrainingAreasResponse> {
    return { data: await this.followUp.areas({ principal, ability }) };
  }

  @Post()
  @RequirePermission('hr.employee.read')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Cargar una capacitación; queda en borrador' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: HrInternalTrainingCreated,
    description: 'Borrador',
  })
  async create(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: HrSaveInternalTrainingBody,
  ): Promise<HrInternalTrainingCreated> {
    return {
      id: await this.trainings.create({ principal, ability }, meta, idempotencyKeyFrom(key), input),
    };
  }

  @Get(':id')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar una capacitación con su material y su gente' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrInternalTrainingResponse,
    description: 'Capacitación',
  })
  async detail(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', UUID) id: string,
  ): Promise<HrInternalTrainingResponse> {
    return this.trainings.get({ principal, ability }, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cambiar una capacitación que no se ha cerrado' })
  async update(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrSaveInternalTrainingBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.trainings.update({ principal, ability }, meta, target, input);
  }
}
