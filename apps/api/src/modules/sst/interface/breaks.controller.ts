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
  Post,
  Query,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  assignBreakRoutineSchema,
  breakAdjustmentListResponseSchema,
  breakDateQuerySchema,
  breakFollowUpSchema,
  breakProgramListResponseSchema,
  breakRecordListResponseSchema,
  breakSummarySchema,
  createBreakProgramSchema,
  sstCreatedResponseSchema,
  voidBreakSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { BreakAdjustments } from '../application/break-adjustments.js';
import { BreakControl } from '../application/break-control.js';
import { BreakPrograms } from '../application/break-programs.js';

class SstBreakDateQuery extends createZodDto(breakDateQuerySchema) {}
class SstBreakSummaryResponse extends createZodDto(breakSummarySchema) {}
class SstBreakRecordsResponse extends createZodDto(breakRecordListResponseSchema) {}
class SstBreakFollowUpResponse extends createZodDto(breakFollowUpSchema) {}
class SstVoidBreakBody extends createZodDto(voidBreakSchema) {}
class SstBreakProgramsResponse extends createZodDto(breakProgramListResponseSchema) {}
class SstCreateProgramBody extends createZodDto(createBreakProgramSchema) {}
class SstCreatedResponse extends createZodDto(sstCreatedResponseSchema) {}
class SstAdjustmentsResponse extends createZodDto(breakAdjustmentListResponseSchema) {}
class SstAssignRoutineBody extends createZodDto(assignBreakRoutineSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// Control, programa y ajustes de las pausas activas (B53). Con sst.read solo se ven cifras; los
// nombres piden sst.break.manage.

@ApiTags('Seguridad y salud en el trabajo')
@Controller('v1/sst')
@ApiPermissionErrors()
export class BreaksController {
  constructor(
    @Inject(BreakControl) private readonly control: BreakControl,
    @Inject(BreakPrograms) private readonly breakPrograms: BreakPrograms,
    @Inject(BreakAdjustments) private readonly adjustments: BreakAdjustments,
  ) {}

  @Get('breaks/summary')
  @RequirePermission('sst.read')
  @ApiOperation({ summary: 'Cifras de las pausas activas del día y del mes, sin nombres' })
  @ZodResponse({ status: HttpStatus.OK, type: SstBreakSummaryResponse, description: 'Cifras' })
  async summary(
    @CurrentPrincipal() principal: Principal,
    @Query() query: SstBreakDateQuery,
  ): Promise<SstBreakSummaryResponse> {
    return this.control.summary(principal, query.date);
  }

  @Get('breaks')
  @RequirePermission('sst.break.manage')
  @ApiOperation({ summary: 'Registro de pausas activas de un día' })
  @ZodResponse({ status: HttpStatus.OK, type: SstBreakRecordsResponse, description: 'Registro' })
  async records(
    @CurrentPrincipal() principal: Principal,
    @Query() query: SstBreakDateQuery,
  ): Promise<SstBreakRecordsResponse> {
    return { data: await this.control.records(principal, query.date) };
  }

  @Get('breaks/follow-up')
  @RequirePermission('sst.break.manage')
  @ApiOperation({ summary: 'Quién va y a quién le faltan pausas ese día' })
  @ZodResponse({ status: HttpStatus.OK, type: SstBreakFollowUpResponse, description: 'Avance' })
  async followUp(
    @CurrentPrincipal() principal: Principal,
    @Query() query: SstBreakDateQuery,
  ): Promise<SstBreakFollowUpResponse> {
    return this.control.followUp(principal, query.date);
  }

  @Post('breaks/:id/actions/void')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.break.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Anular una pausa con su motivo' })
  async void(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: SstVoidBreakBody,
  ): Promise<void> {
    await this.control.void(
      principal,
      meta,
      { id, version: versionFromIfMatch(version) },
      input.reason,
    );
  }

  @Get('breaks/programs')
  @RequirePermission('sst.break.manage')
  @ApiOperation({ summary: 'Versiones del programa de pausas activas' })
  @ZodResponse({ status: HttpStatus.OK, type: SstBreakProgramsResponse, description: 'Programa' })
  async programs(@CurrentPrincipal() principal: Principal): Promise<SstBreakProgramsResponse> {
    return { data: await this.breakPrograms.list(principal) };
  }

  @Post('breaks/programs')
  @RequirePermission('sst.break.manage')
  @ApiOperation({ summary: 'Poner a regir un programa desde hoy o más adelante' })
  @ZodResponse({ status: HttpStatus.CREATED, type: SstCreatedResponse, description: 'Creado' })
  async createProgram(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() input: SstCreateProgramBody,
  ): Promise<SstCreatedResponse> {
    return { id: await this.breakPrograms.create(principal, meta, input) };
  }

  @Post('breaks/adjustments/read')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sst.break.manage')
  @ApiOperation({ summary: 'Consultar los ajustes pedidos; la consulta queda registrada' })
  @ZodResponse({ status: HttpStatus.OK, type: SstAdjustmentsResponse, description: 'Ajustes' })
  async readAdjustments(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
  ): Promise<SstAdjustmentsResponse> {
    return { data: await this.adjustments.list(principal, meta) };
  }

  @Post('breaks/adjustments/:id/actions/assign')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('sst.break.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Asignar una rutina a quien pidió un ajuste' })
  async assign(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: SstAssignRoutineBody,
  ): Promise<void> {
    await this.adjustments.assign(
      principal,
      meta,
      { id, version: versionFromIfMatch(version) },
      input.material_id,
    );
  }
}
