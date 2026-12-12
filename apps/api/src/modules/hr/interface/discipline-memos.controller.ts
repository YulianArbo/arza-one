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
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  disciplinaryMemoListResponseSchema,
  disciplinaryMemoSchema,
  downloadLinkResponseSchema,
  hrCreatedResponseSchema,
  issueDisciplinaryMemoSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { DisciplinaryMemos } from '../application/disciplinary-memos.js';

class MemoListResponse extends createZodDto(disciplinaryMemoListResponseSchema) {}
class MemoResponse extends createZodDto(disciplinaryMemoSchema) {}
class IssueMemoBody extends createZodDto(issueDisciplinaryMemoSchema) {}
class MemoCreatedResponse extends createZodDto(hrCreatedResponseSchema) {}
class LinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

// Memorandos de instrucción (B51, E6.2, decisión 54): no son sanciones. Los emite Talento humano;
// la lista no muestra el contenido y cada consulta del memorando completo queda registrada.

@ApiTags('Talento Humano')
@Controller('v1/hr/disciplinary-memos')
@ApiPermissionErrors()
@RequirePermission('hr.disciplinary.manage')
export class DisciplineMemosController {
  constructor(@Inject(DisciplinaryMemos) private readonly memos: DisciplinaryMemos) {}

  @Get()
  @ApiOperation({ summary: 'Consultar los memorandos de instrucción (sin el contenido)' })
  @ZodResponse({ status: HttpStatus.OK, type: MemoListResponse, description: 'Memorandos' })
  async list(@CurrentPrincipal() principal: Principal): Promise<MemoListResponse> {
    return { data: await this.memos.list(principal) };
  }

  @Post()
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Emitir un memorando de instrucción' })
  @ZodResponse({ status: HttpStatus.CREATED, type: MemoCreatedResponse, description: 'Emitido' })
  async issue(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: IssueMemoBody,
  ): Promise<MemoCreatedResponse> {
    return { id: await this.memos.issue(principal, meta, idempotencyKeyFrom(key), input) };
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Consultar el memorando completo; la consulta queda registrada' })
  @ZodResponse({ status: HttpStatus.OK, type: MemoResponse, description: 'Memorando' })
  async detail(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<MemoResponse> {
    return this.memos.detail(principal, meta, id);
  }

  @Post(':id/download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Abrir el memorando en PDF' })
  @ZodResponse({ status: HttpStatus.OK, type: LinkResponse, description: 'Enlace temporal' })
  async download(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<LinkResponse> {
    return this.memos.link(principal, meta, id);
  }
}
