import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  errorResponseSchema,
  publicCertificateRequestSchema,
  publicCertificateSchema,
} from '@arza/contracts';
import type { Response } from 'express';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '../../../platform/access/access.decorators.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiCommonErrors } from '../../../platform/openapi/api-common-errors.js';
import { PublicCertificates } from '../application/certificate-public.js';

class PublicCertificateRequest extends createZodDto(publicCertificateRequestSchema) {}
class PublicCertificateResponse extends createZodDto(publicCertificateSchema) {}
// El nombre de la clase es el nombre del esquema en el OpenAPI.
class PublicCertificateErrorResponse extends createZodDto(errorResponseSchema) {}

/** Pocas peticiones por minuto: la llave no se adivina probando. */
const LINK_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

const LINK_NOT_VALID = {
  status: HttpStatus.NOT_FOUND,
  type: PublicCertificateErrorResponse.Output,
  description: 'El enlace no existe, venció o se reemplazó por uno más reciente',
};

/**
 * El certificado laboral del personal retirado (B51, decisión 34): se abre con el enlace de su
 * correo personal, sin sesión, durante 30 días. La llave va en el cuerpo de la petición, nunca en
 * la dirección: así no queda en los registros.
 */
@ApiTags('Talento Humano: certificado por enlace')
@Controller('v1/public/hr/certificates')
@Public()
@Throttle(LINK_THROTTLE)
@ApiCommonErrors()
export class PublicCertificatesController {
  constructor(@Inject(PublicCertificates) private readonly certificates: PublicCertificates) {}

  @Post('open')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Datos del enlace', description: 'Código, empresa y vencimiento.' })
  @ZodResponse({ status: HttpStatus.OK, type: PublicCertificateResponse, description: 'El enlace' })
  @ApiResponse(LINK_NOT_VALID)
  async open(
    @Body() body: PublicCertificateRequest,
    @Meta() meta: RequestMeta,
  ): Promise<PublicCertificateResponse> {
    return this.certificates.open(body.token, meta);
  }

  @Post('document')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'El PDF', description: 'El certificado laboral, para guardarlo.' })
  @ApiProduces('application/pdf')
  @ApiResponse({ status: HttpStatus.OK, description: 'El PDF' })
  @ApiResponse(LINK_NOT_VALID)
  async document(
    @Body() body: PublicCertificateRequest,
    @Res({ passthrough: true }) response: Response,
    @Meta() meta: RequestMeta,
  ): Promise<StreamableFile> {
    const file = await this.certificates.document(body.token, meta);
    response.attachment(file.fileName);
    return new StreamableFile(file.content, { type: file.mimeType, length: file.sizeBytes });
  }
}
