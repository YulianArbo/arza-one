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
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  hrCreatedResponseSchema,
  orderTrainingQuestionsSchema,
  trainingQuestionBodySchema,
  trainingQuestionListResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import type { AppAbility } from '../../../platform/access/ability.js';
import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { InternalTrainingQuestions } from '../application/internal-training-questions.js';

class HrTrainingQuestionBody extends createZodDto(trainingQuestionBodySchema) {}
class HrTrainingQuestionOrderBody extends createZodDto(orderTrainingQuestionsSchema) {}
class HrTrainingQuestionCreated extends createZodDto(hrCreatedResponseSchema) {}
class HrTrainingQuestionsResponse extends createZodDto(trainingQuestionListResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión de la capacitación' };

// Cuestionario de una capacitación interna (B53): lo escribe quien la carga, mientras es borrador.

@ApiTags('Talento Humano')
@Controller('v1/hr/internal-trainings')
@ApiPermissionErrors()
export class InternalTrainingQuestionsController {
  constructor(
    @Inject(InternalTrainingQuestions) private readonly questions: InternalTrainingQuestions,
  ) {}

  @Get(':id/questions')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar las preguntas con sus respuestas' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingQuestionsResponse,
    description: 'Preguntas',
  })
  async list(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', UUID) id: string,
  ): Promise<HrTrainingQuestionsResponse> {
    return { data: await this.questions.list({ principal, ability }, id) };
  }

  @Post(':id/questions')
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Agregar una pregunta al borrador' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: HrTrainingQuestionCreated,
    description: 'Pregunta agregada',
  })
  async add(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrTrainingQuestionBody,
  ): Promise<HrTrainingQuestionCreated> {
    const target = { id, version: versionFromIfMatch(version) };
    return { id: await this.questions.add({ principal, ability }, meta, target, input.content) };
  }

  @Put(':id/questions/order')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cambiar el orden de las preguntas' })
  async order(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrTrainingQuestionOrderBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.questions.order({ principal, ability }, meta, target, input.question_ids);
  }

  @Patch(':id/questions/:questionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Corregir una pregunta del borrador' })
  async update(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('questionId', UUID) questionId: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrTrainingQuestionBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.questions.update({ principal, ability }, meta, target, questionId, input.content);
  }

  @Delete(':id/questions/:questionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Quitar una pregunta del borrador' })
  async remove(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('questionId', UUID) questionId: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.questions.remove({ principal, ability }, meta, target, questionId);
  }
}
