import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createUploadRequestSchema,
  downloadLinkResponseSchema,
  myFileResponseSchema,
  submitFileSupportSchema,
  uploadLinkResponseSchema,
  type FileItemCode,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { MyFile } from '../application/my-file.js';
import { FileItemPipe } from './file-item.pipe.js';

class MyFileResponse extends createZodDto(myFileResponseSchema) {}
class SubmitSupportBody extends createZodDto(submitFileSupportSchema) {}
class MySupportLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
class MyUploadRequest extends createZodDto(createUploadRequestSchema) {}
class MyUploadLinkResponse extends createZodDto(uploadLinkResponseSchema) {}

// Mi historia laboral (B51, E3, numeral 15.4 «Propiedad»): solo la de la propia persona.

@ApiTags('Talento Humano')
@Controller('v1/hr/me/file')
@ApiPermissionErrors()
@RequirePermission('hr.employee.read')
export class MyFileController {
  constructor(@Inject(MyFile) private readonly file: MyFile) {}

  @Get()
  @ApiOperation({ summary: 'Mi historia laboral: ítems, estado y motivo de rechazo' })
  @ZodResponse({ status: HttpStatus.OK, type: MyFileResponse, description: 'Mi historia laboral' })
  async list(@CurrentPrincipal() principal: Principal): Promise<MyFileResponse> {
    return { data: await this.file.list(principal) };
  }

  @Post('uploads')
  @ApiOperation({
    summary: 'Pedir el enlace para subir mi soporte',
    description: 'Solo para quien tiene ficha. El archivo pasa por el antivirus antes de enviarlo.',
  })
  @ZodResponse({ status: HttpStatus.CREATED, type: MyUploadLinkResponse, description: 'Enlace' })
  async requestUpload(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: MyUploadRequest,
  ): Promise<MyUploadLinkResponse> {
    return this.file.requestUpload(principal, body, meta);
  }

  @Post(':item/supports')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión del ítem' })
  @ApiOperation({ summary: 'Subir mi soporte de un ítem: queda por revisar' })
  async submit(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('item', FileItemPipe) item: FileItemCode,
    @Headers('if-match') version: string | undefined,
    @Body() input: SubmitSupportBody,
  ): Promise<void> {
    await this.file.submit(principal, meta, { item, version: versionFromIfMatch(version) }, input);
  }

  @Post(':item/download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Abrir el soporte que yo subí' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: MySupportLinkResponse,
    description: 'Enlace temporal',
  })
  async link(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('item', FileItemPipe) item: FileItemCode,
  ): Promise<MySupportLinkResponse> {
    return this.file.link(principal, meta, item);
  }
}
