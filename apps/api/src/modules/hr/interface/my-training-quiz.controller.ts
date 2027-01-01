import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ownTrainingQuizSchema,
  saveTrainingAnswersSchema,
  trainingAttemptSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { MyTrainingQuiz } from '../application/my-training-quiz.js';

class HrOwnTrainingQuizResponse extends createZodDto(ownTrainingQuizSchema) {}
class HrTrainingAttemptResponse extends createZodDto(trainingAttemptSchema) {}
class HrTrainingAnswersBody extends createZodDto(saveTrainingAnswersSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

// Responder el cuestionario (B53): la persona sale siempre de la sesión y las respuestas correctas
// no viajan antes de que correspondan.

@ApiTags('Talento Humano')
@Controller('v1/hr/me/internal-trainings')
@ApiPermissionErrors()
export class MyTrainingQuizController {
  constructor(@Inject(MyTrainingQuiz) private readonly quiz: MyTrainingQuiz) {}

  @Get(':id/quiz')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar cómo va con el cuestionario' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrOwnTrainingQuizResponse,
    description: 'Mi cuestionario',
  })
  async summary(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrOwnTrainingQuizResponse> {
    return this.quiz.summary(principal, meta, id);
  }

  @Post(':id/attempts')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Empezar un intento o seguir el que tiene abierto' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingAttemptResponse,
    description: 'Intento abierto',
  })
  async start(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrTrainingAttemptResponse> {
    return this.quiz.start(principal, meta, id);
  }

  @Get(':id/attempts/:attemptId')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar un intento propio' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingAttemptResponse,
    description: 'Intento',
  })
  async attempt(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('attemptId', UUID) attemptId: string,
  ): Promise<HrTrainingAttemptResponse> {
    return this.quiz.attempt(principal, meta, id, attemptId);
  }

  @Patch(':id/attempts/:attemptId')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Guardar lo respondido' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingAttemptResponse,
    description: 'Intento',
  })
  async save(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('attemptId', UUID) attemptId: string,
    @Body() input: HrTrainingAnswersBody,
  ): Promise<HrTrainingAttemptResponse> {
    return this.quiz.save(principal, meta, { id, attemptId }, input);
  }

  @Post(':id/attempts/:attemptId/actions/submit')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Enviar y calificar; enviarlo otra vez devuelve el mismo resultado' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingAttemptResponse,
    description: 'Resultado',
  })
  async submit(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('attemptId', UUID) attemptId: string,
    @Body() input: HrTrainingAnswersBody,
  ): Promise<HrTrainingAttemptResponse> {
    return this.quiz.submit(principal, meta, { id, attemptId }, input);
  }
}
