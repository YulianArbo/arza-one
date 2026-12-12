import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  errorResponseSchema,
  imageUploadRequestSchema,
  setImageRequestSchema,
  uploadLinkResponseSchema,
} from '@arza/contracts';
import type { Response } from 'express';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import type { AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { imageResponse } from '../../../platform/http/image-response.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmployeePhoto } from '../application/employee-photo.js';

class ImageUploadRequest extends createZodDto(imageUploadRequestSchema) {}
class SetImageRequest extends createZodDto(setImageRequestSchema) {}
class UploadLinkResponse extends createZodDto(uploadLinkResponseSchema) {}
class ErrorResponse extends createZodDto(errorResponseSchema) {}

/** Foto del colaborador en la ficha, puesta por Talento Humano (B51, E3, decisión 17). */
@ApiTags('Talento Humano')
@Controller('v1/hr/employees/:id/photo')
@ApiPermissionErrors()
export class EmployeePhotoController {
  constructor(@Inject(EmployeePhoto) private readonly photo: EmployeePhoto) {}

  @Post('uploads')
  @RequirePermission('hr.employee.manage')
  @ApiOperation({
    summary: 'Pedir el enlace para subir la foto del colaborador',
    description: 'PNG o JPG de hasta 2 MB. Después de subirla, el antivirus la revisa.',
  })
  @ZodResponse({ status: HttpStatus.CREATED, type: UploadLinkResponse, description: 'Enlace' })
  async requestUpload(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() body: ImageUploadRequest,
    @Meta() meta: RequestMeta,
  ): Promise<UploadLinkResponse> {
    return this.photo.requestUpload(principal, id, body, meta);
  }

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiOperation({ summary: 'Usar una imagen ya revisada como foto del colaborador' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Foto cambiada' })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    type: ErrorResponse.Output,
    description: 'La imagen no la subió quien actúa, no es PNG o JPG, o no ha pasado el antivirus',
  })
  async setPhoto(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() body: SetImageRequest,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.photo.set(principal, id, body.file_id, meta);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiOperation({ summary: 'Quitar la foto del colaborador; vuelven las iniciales' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Foto quitada' })
  async removePhoto(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.photo.remove(principal, id, meta);
  }

  @Get()
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Foto del colaborador' })
  @ApiProduces('image/png', 'image/jpeg')
  @ApiResponse({ status: HttpStatus.OK, description: 'La imagen' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    type: ErrorResponse.Output,
    description: 'El colaborador no tiene foto o no está disponible',
  })
  async getPhoto(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return imageResponse(response, await this.photo.open({ principal, ability }, id));
  }
}
