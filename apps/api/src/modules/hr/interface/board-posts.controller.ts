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
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  downloadLinkResponseSchema,
  hrCreatedResponseSchema,
  managedBoardPostListResponseSchema,
  pinBoardPostSchema,
  saveBoardPostSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { BoardPosts } from '../application/board-posts.js';
import { WellbeingLinks } from '../application/wellbeing-links.js';

class HrBoardPostsResponse extends createZodDto(managedBoardPostListResponseSchema) {}
class HrSaveBoardPostBody extends createZodDto(saveBoardPostSchema) {}
class HrPinBoardPostBody extends createZodDto(pinBoardPostSchema) {}
class HrWellbeingCreatedResponse extends createZodDto(hrCreatedResponseSchema) {}
class HrWellbeingLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// La cartelera de bienestar que publica Talento humano (B53).

@ApiTags('Talento Humano')
@Controller('v1/hr')
@ApiPermissionErrors()
export class BoardPostsController {
  constructor(
    @Inject(BoardPosts) private readonly posts: BoardPosts,
    @Inject(WellbeingLinks) private readonly links: WellbeingLinks,
  ) {}

  @Get('board-posts')
  @RequirePermission('hr.wellbeing.manage')
  @ApiOperation({ summary: 'Consultar las publicaciones de la cartelera' })
  @ZodResponse({ status: HttpStatus.OK, type: HrBoardPostsResponse, description: 'Cartelera' })
  async list(@CurrentPrincipal() principal: Principal): Promise<HrBoardPostsResponse> {
    return { data: await this.posts.list(principal) };
  }

  @Post('board-posts')
  @RequirePermission('hr.wellbeing.manage')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Publicar en la cartelera de bienestar' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: HrWellbeingCreatedResponse,
    description: 'Publicada',
  })
  async create(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: HrSaveBoardPostBody,
  ): Promise<HrWellbeingCreatedResponse> {
    return { id: await this.posts.create(principal, meta, idempotencyKeyFrom(key), input) };
  }

  @Patch('board-posts/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.wellbeing.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cambiar una publicación de la cartelera' })
  async update(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrSaveBoardPostBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.posts.update(principal, meta, target, input);
  }

  @Post('board-posts/:id/actions/pin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.wellbeing.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Poner de primera una publicación, o quitarla de ahí' })
  async pin(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrPinBoardPostBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.posts.pin(principal, meta, target, input.pinned);
  }

  @Post('board-posts/:id/actions/end')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.wellbeing.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Terminar una publicación antes de su fecha' })
  async end(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.posts.end(principal, meta, target);
  }

  @Post('board-posts/:id/image/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.wellbeing.manage')
  @ApiOperation({ summary: 'Abrir la imagen de una publicación' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrWellbeingLinkResponse,
    description: 'Enlace temporal',
  })
  async image(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrWellbeingLinkResponse> {
    return this.links.image(principal, meta, id, false);
  }
}
