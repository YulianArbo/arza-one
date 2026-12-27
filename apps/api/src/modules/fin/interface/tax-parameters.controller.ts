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
  Put,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  correctTaxParameterRequestSchema,
  createTaxParameterVersionRequestSchema,
  decideTaxParameterRequestSchema,
  errorResponseSchema,
  taxParameterHistoryResponseSchema,
  taxParameterListResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { TaxParameterChangesUseCase } from '../application/tax-parameter-changes.js';
import { TaxParametersUseCase } from '../application/tax-parameters.js';

class TaxParameterListResponse extends createZodDto(taxParameterListResponseSchema) {}
class TaxParameterHistoryResponse extends createZodDto(taxParameterHistoryResponseSchema) {}
class CreateTaxParameterVersionRequest extends createZodDto(
  createTaxParameterVersionRequestSchema,
) {}
class CorrectTaxParameterRequest extends createZodDto(correctTaxParameterRequestSchema) {}
class DecideTaxParameterRequest extends createZodDto(decideTaxParameterRequestSchema) {}
// El nombre de la clase es el nombre del esquema en el OpenAPI.
class FinErrorResponse extends createZodDto(errorResponseSchema) {}

const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', description: 'Versión del valor', required: true };

/** Parámetros tributarios y laborales (M10; numeral 12.4; B23 y B52). */
@ApiTags('Finanzas')
@Controller('v1/finance/tax-parameters')
@ApiPermissionErrors()
export class TaxParametersController {
  constructor(
    @Inject(TaxParametersUseCase) private readonly taxes: TaxParametersUseCase,
    @Inject(TaxParameterChangesUseCase) private readonly changes: TaxParameterChangesUseCase,
  ) {}

  @RequirePermission('finance.tax_parameter.manage')
  @Get()
  @ApiOperation({
    summary: 'Parámetros con su valor de hoy, el programado y los que faltan por autorizar',
  })
  @ZodResponse({ status: HttpStatus.OK, type: TaxParameterListResponse, description: 'Parámetros' })
  async list(@CurrentPrincipal() principal: Principal): Promise<TaxParameterListResponse> {
    return { data: await this.taxes.list(principal) };
  }

  @RequirePermission('finance.tax_parameter.manage')
  @Get(':key/history')
  @ApiOperation({ summary: 'Todos los valores de un parámetro' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: TaxParameterHistoryResponse,
    description: 'Historial',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    type: FinErrorResponse.Output,
    description: 'No existe',
  })
  async history(
    @CurrentPrincipal() principal: Principal,
    @Param('key') key: string,
  ): Promise<TaxParameterHistoryResponse> {
    return this.taxes.history(principal, key);
  }

  @RequirePermission('finance.tax_parameter.manage')
  @Post('versions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Cargar un valor nuevo',
    description:
      'Queda por autorizar: rige cuando otra persona de Finanzas lo aprueba. Una clave nueva exige su nombre, grupo y unidad.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Valor cargado' })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    type: FinErrorResponse.Output,
    description: 'Datos inválidos o una fecha que reescribe el pasado',
  })
  async createVersion(
    @CurrentPrincipal() principal: Principal,
    @Body() body: CreateTaxParameterVersionRequest,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.changes.propose({ principal, meta }, body);
  }

  @RequirePermission('finance.tax_parameter.manage')
  @Put('versions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Corregir un valor que aún no se autoriza' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Valor corregido' })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    type: FinErrorResponse.Output,
    description: 'Ya se decidió o alguien lo cambió',
  })
  async correct(
    @CurrentPrincipal() principal: Principal,
    @Param('id', UUID) id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: CorrectTaxParameterRequest,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.changes.correct(
      { principal, meta },
      { id, version: versionFromIfMatch(ifMatch) },
      body,
    );
  }

  @RequirePermission('finance.tax_parameter.approve')
  @Post('versions/:id/decision')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiHeader(IF_MATCH)
  @ApiOperation({
    summary: 'Autorizar o rechazar un valor',
    description:
      'Lo decide una persona distinta de quien lo cargó. Al autorizarlo, el anterior termina el día antes y se conserva.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Decisión registrada' })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    type: FinErrorResponse.Output,
    description: 'Lo cargó la misma persona, está por confirmar o ya se decidió',
  })
  async decide(
    @CurrentPrincipal() principal: Principal,
    @Param('id', UUID) id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: DecideTaxParameterRequest,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.changes.decide(
      { principal, meta },
      { id, version: versionFromIfMatch(ifMatch) },
      body,
    );
  }
}
