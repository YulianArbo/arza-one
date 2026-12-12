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
  Patch,
  Post,
  Query,
  Res,
  type StreamableFile,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  downloadLinkResponseSchema,
  entryEditorStepSchema,
  entryListResponseSchema,
  entryQuerySchema,
  entryReviewStepSchema,
  publishEntrySchema,
  saveEntrySchema,
  siteCreatedResponseSchema,
  siteImageUploadRequestSchema,
  uploadLinkResponseSchema,
} from '@arza/contracts';
import type { Response } from 'express';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { imageResponse } from '../../../platform/http/image-response.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { Entries } from '../application/entries.js';

class SiteEntryList extends createZodDto(entryListResponseSchema) {}
class SiteEntryQuery extends createZodDto(entryQuerySchema) {}
class SiteEntryBody extends createZodDto(saveEntrySchema) {}
class SiteEntryEditorStep extends createZodDto(entryEditorStepSchema) {}
class SiteEntryReviewStep extends createZodDto(entryReviewStepSchema) {}
class SiteEntryPublishBody extends createZodDto(publishEntrySchema) {}
class SiteEntryCreated extends createZodDto(siteCreatedResponseSchema) {}
class SiteEntryImageUpload extends createZodDto(siteImageUploadRequestSchema) {}
class SiteEntryUploadLink extends createZodDto(uploadLinkResponseSchema) {}
class SiteEntryAuthorizationLink extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// Proyectos y noticias del sitio (B49, E6): un permiso para redactar y otro para aprobar, publicar
// y retirar (decisión 1).

@ApiTags('Sitio web')
@Controller('v1/site/entries')
@ApiPermissionErrors()
export class EntriesController {
  constructor(@Inject(Entries) private readonly entries: Entries) {}

  @Get()
  @RequirePermission('web.entry.read')
  @ApiOperation({ summary: 'Proyectos o noticias, en cualquier estado' })
  @ZodResponse({ status: HttpStatus.OK, type: SiteEntryList, description: 'Contenidos' })
  async list(
    @CurrentPrincipal() principal: Principal,
    @Query() query: SiteEntryQuery,
  ): Promise<SiteEntryList> {
    return { data: await this.entries.list(principal, query.kind) };
  }

  @Post()
  @RequirePermission('web.entry.manage')
  @ApiOperation({ summary: 'Crear un proyecto o una noticia en borrador' })
  @ZodResponse({ status: HttpStatus.CREATED, type: SiteEntryCreated, description: 'Creado' })
  async create(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() input: SiteEntryBody,
  ): Promise<SiteEntryCreated> {
    return { id: await this.entries.create(principal, meta, input) };
  }

  @Post('uploads')
  @RequirePermission('web.entry.manage')
  @ApiOperation({ summary: 'Enlace para subir la imagen principal' })
  @ZodResponse({ status: HttpStatus.CREATED, type: SiteEntryUploadLink, description: 'Enlace' })
  requestUpload(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() input: SiteEntryImageUpload,
  ): Promise<SiteEntryUploadLink> {
    return this.entries.requestUpload(principal, meta, input);
  }

  @Post(':id/authorization/download-link')
  @RequirePermission('web.entry.read')
  @ApiOperation({ summary: 'Enlace a la autorización firmada por el cliente' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: SiteEntryAuthorizationLink,
    description: 'Enlace de cinco minutos',
  })
  authorizationLink(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<SiteEntryAuthorizationLink> {
    return this.entries.authorizationLink(principal, meta, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('web.entry.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Editar un borrador' })
  async update(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: SiteEntryBody,
  ): Promise<void> {
    await this.entries.update(principal, meta, { id, version: versionFromIfMatch(version) }, input);
  }

  @Post(':id/actions/edit')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('web.entry.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Enviar a revisión o volver a borrador' })
  async editorStep(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: SiteEntryEditorStep,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.entries.act(principal, meta, target, { step: input.step, publishAt: null });
  }

  @Post(':id/actions/review')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('web.entry.publish')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Aprobar, devolver o retirar' })
  async reviewStep(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: SiteEntryReviewStep,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.entries.act(principal, meta, target, { step: input.step, publishAt: null });
  }

  @Post(':id/actions/publish')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('web.entry.publish')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Publicar lo aprobado, ya o en una fecha futura' })
  async publish(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: SiteEntryPublishBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    const move = { step: 'publish', publishAt: input.publish_at } as const;
    await this.entries.act(principal, meta, target, move);
  }

  @Get(':id/image')
  @RequirePermission('web.entry.read')
  @ApiOperation({ summary: 'Imagen principal, en cualquier estado' })
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @ApiResponse({ status: HttpStatus.OK, description: 'La imagen' })
  async image(
    @CurrentPrincipal() principal: Principal,
    @Param('id', UUID) id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return imageResponse(response, await this.entries.image(principal, id));
  }
}
