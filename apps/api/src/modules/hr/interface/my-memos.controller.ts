import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  downloadLinkResponseSchema,
  ownDisciplinaryMemoListResponseSchema,
  replyDisciplinaryMemoSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { OwnDisciplinaryMemos } from '../application/disciplinary-memos-own.js';

class OwnMemoListResponse extends createZodDto(ownDisciplinaryMemoListResponseSchema) {}
class ReplyBody extends createZodDto(replyDisciplinaryMemoSchema) {}
class LinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

// Los memorandos de instrucción del colaborador (B51, E6.2, decisión 54): los lee, confirma la
// lectura y responde una vez. Solo los propios; cada consulta y descarga queda registrada.

@ApiTags('Talento Humano')
@Controller('v1/hr/me/disciplinary-memos')
@ApiPermissionErrors()
@RequirePermission('hr.employee.read')
export class MyMemosController {
  constructor(@Inject(OwnDisciplinaryMemos) private readonly memos: OwnDisciplinaryMemos) {}

  @Post('read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mis memorandos de instrucción; la consulta queda registrada' })
  @ZodResponse({ status: HttpStatus.OK, type: OwnMemoListResponse, description: 'Memorandos' })
  async mine(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
  ): Promise<OwnMemoListResponse> {
    return { data: await this.memos.mine(principal, meta) };
  }

  @Post(':id/actions/acknowledge')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Confirmar que leí el memorando' })
  async acknowledge(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<void> {
    await this.memos.acknowledge(principal, meta, id);
  }

  @Post(':id/actions/reply')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Responder el memorando por escrito (una sola vez)' })
  async reply(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Body() input: ReplyBody,
  ): Promise<void> {
    await this.memos.reply(principal, meta, id, input);
  }

  @Post(':id/download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Abrir mi memorando en PDF' })
  @ZodResponse({ status: HttpStatus.OK, type: LinkResponse, description: 'Enlace temporal' })
  async download(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<LinkResponse> {
    return this.memos.link(principal, meta, id);
  }
}
