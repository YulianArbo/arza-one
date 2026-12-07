import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { attachContractDocumentSchema, errorResponseSchema } from '@arza/contracts';
import { createZodDto } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { ContractDocument } from '../application/contract-document.js';

class AttachContractDocumentRequest extends createZodDto(attachContractDocumentSchema) {}
class ErrorResponse extends createZodDto(errorResponseSchema) {}

/** PDF de un contrato registrado que no lo tenía (B51, E4, decisión 24). */
@ApiTags('Talento Humano')
@Controller('v1/hr/employees/:id/contract/document')
@ApiPermissionErrors()
export class ContractDocumentController {
  constructor(@Inject(ContractDocument) private readonly document: ContractDocument) {}

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión del contrato' })
  @ApiOperation({
    summary: 'Adjuntar el PDF de un contrato registrado',
    description:
      'Queda como el documento del contrato y como el soporte recibido del ítem 13 de la historia laboral.',
  })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'PDF adjunto' })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    type: ErrorResponse.Output,
    description: 'El contrato no es registrado, ya tiene PDF o cambió la versión',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    type: ErrorResponse.Output,
    description: 'El PDF no lo cargó quien actúa o no ha pasado el antivirus',
  })
  async attach(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() body: AttachContractDocumentRequest,
  ): Promise<void> {
    await this.document.attach(
      principal,
      meta,
      { employeeId: id, version: versionFromIfMatch(version) },
      body.file_id,
    );
  }
}
