import {
  Body,
  Controller,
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
import { errorResponseSchema, saveContractTermsSchema, sendContractSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { ContractPreparation } from '../application/contract-preparation.js';

class SaveContractTermsBody extends createZodDto(saveContractTermsSchema) {}
class SendContractBody extends createZodDto(sendContractSchema) {}
class ErrorResponse extends createZodDto(errorResponseSchema) {}

const UUID = new ParseUUIDPipe({ version: '7' });
const VERSION = { name: 'If-Match', required: true, description: 'Versión del contrato' };
const CONFLICT = {
  status: HttpStatus.CONFLICT,
  type: ErrorResponse.Output,
  description: 'El contrato no está en preparación, le faltan datos o cambió la versión',
};

/** Contrato laboral con el formato oficial: condiciones, PDF y envío a firma (B52). */
@ApiTags('Talento Humano')
@Controller('v1/hr/employees/:id/contract')
@ApiPermissionErrors()
export class ContractPreparationController {
  constructor(@Inject(ContractPreparation) private readonly preparation: ContractPreparation) {}

  @Put('terms')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader(VERSION)
  @ApiOperation({ summary: 'Guardar las condiciones del contrato en preparación' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Condiciones guardadas' })
  @ApiResponse(CONFLICT)
  async saveTerms(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Headers('if-match') version: string | undefined,
    @Body() body: SaveContractTermsBody,
  ): Promise<void> {
    const target = { employeeId, version: versionFromIfMatch(version) };
    await this.preparation.saveTerms(principal, meta, target, body.terms);
  }

  @Post('actions/generate')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader(VERSION)
  @ApiOperation({
    summary: 'Generar el contrato con el formato oficial',
    description: 'Llena el Word publicado; el PDF queda listo para revisar en unos segundos.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Contrato en generación' })
  @ApiResponse(CONFLICT)
  async generate(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { employeeId, version: versionFromIfMatch(version) };
    await this.preparation.generate(principal, meta, target);
  }

  @Post('actions/send')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader(VERSION)
  @ApiOperation({
    summary: 'Enviar a firma el contrato revisado',
    description:
      'Firma la persona, su representante legal si es un aprendiz menor de edad, y la empresa.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Contrato en firma' })
  @ApiResponse(CONFLICT)
  async send(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Body() _body: SendContractBody,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { employeeId, version: versionFromIfMatch(version) };
    await this.preparation.send(principal, meta, target);
  }
}
