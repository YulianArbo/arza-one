import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  type StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  entryKindSchema,
  errorResponseSchema,
  publicEntryListResponseSchema,
  publicEntryQuerySchema,
  publicEntrySchema,
} from '@arza/contracts';
import type { Response } from 'express';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '../../../platform/access/access.decorators.js';
import { imageResponse } from '../../../platform/http/image-response.js';
import { ApiCommonErrors } from '../../../platform/openapi/api-common-errors.js';
import { EntriesPublic } from '../application/entries-public.js';
import { webNotFound } from '../application/web-support.js';

class PublicEntryListResponse extends createZodDto(publicEntryListResponseSchema) {}
class PublicEntryQuery extends createZodDto(publicEntryQuerySchema) {}
class PublicEntryResponse extends createZodDto(publicEntrySchema) {}
class PublicEntryErrorResponse extends createZodDto(errorResponseSchema) {}

const READ_THROTTLE = { default: { limit: 120, ttl: 60_000 } };
const NOT_FOUND = {
  status: HttpStatus.NOT_FOUND,
  type: PublicEntryErrorResponse.Output,
  description: 'No existe o no está publicado',
};

/** Proyectos y noticias publicados de la empresa del sitio (B49, E6), sin sesión. */
@ApiTags('Sitio público')
@Controller('v1/public/entries')
@Public()
@Throttle(READ_THROTTLE)
@ApiCommonErrors()
export class EntriesPublicController {
  constructor(@Inject(EntriesPublic) private readonly entries: EntriesPublic) {}

  @Get()
  @ApiOperation({ summary: 'Proyectos o noticias publicados' })
  @ZodResponse({ status: HttpStatus.OK, type: PublicEntryListResponse, description: 'Lista' })
  async list(@Query() query: PublicEntryQuery): Promise<PublicEntryListResponse> {
    return { data: await this.entries.list(query) };
  }

  @Get(':id/image')
  @ApiOperation({ summary: 'Imagen de un proyecto o una noticia publicados' })
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @ApiResponse({ status: HttpStatus.OK, description: 'La imagen' })
  @ApiResponse(NOT_FOUND)
  async image(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return imageResponse(response, await this.entries.image(id));
  }

  @Get(':kind/:slug')
  @ApiOperation({ summary: 'Un proyecto o una noticia publicados, por su dirección' })
  @ApiResponse(NOT_FOUND)
  @ZodResponse({ status: HttpStatus.OK, type: PublicEntryResponse, description: 'Contenido' })
  async entry(
    @Param('kind') kind: string,
    @Param('slug') slug: string,
  ): Promise<PublicEntryResponse> {
    const parsed = entryKindSchema.safeParse(kind);
    if (!parsed.success) throw webNotFound('Esta dirección no existe.');
    return this.entries.entry(parsed.data, slug);
  }
}
