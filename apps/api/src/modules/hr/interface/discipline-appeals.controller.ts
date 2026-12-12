import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  disciplinaryCaseSchema,
  disciplinaryDocumentSchema,
  disciplinaryListResponseSchema,
  downloadLinkResponseSchema,
  resolveAppealSchema,
  type DisciplinaryDocument,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { DisciplinaryReviews } from '../application/disciplinary-reviews.js';

class AppealListResponse extends createZodDto(disciplinaryListResponseSchema) {}
class AppealCaseResponse extends createZodDto(disciplinaryCaseSchema) {}
class ResolveBody extends createZodDto(resolveAppealSchema) {}
class LinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

// Impugnaciones de las decisiones disciplinarias (B51, E6.2, decisión 55). Las resuelve la
// Dirección, nunca quien decidió el caso. Solo los casos impugnados; cada consulta queda registrada.

@ApiTags('Talento Humano')
@Controller('v1/hr/disciplinary-appeals')
@ApiPermissionErrors()
@RequirePermission('hr.disciplinary.review')
export class DisciplineAppealsController {
  constructor(@Inject(DisciplinaryReviews) private readonly reviews: DisciplinaryReviews) {}

  @Get()
  @ApiOperation({
    summary: 'Consultar las decisiones disciplinarias impugnadas (sin el contenido)',
  })
  @ZodResponse({ status: HttpStatus.OK, type: AppealListResponse, description: 'Impugnaciones' })
  async list(@CurrentPrincipal() principal: Principal): Promise<AppealListResponse> {
    return { data: await this.reviews.list(principal) };
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Consultar el caso impugnado completo; la consulta queda registrada' })
  @ZodResponse({ status: HttpStatus.OK, type: AppealCaseResponse, description: 'Caso' })
  async detail(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<AppealCaseResponse> {
    return this.reviews.detail(principal, meta, id);
  }

  @Post(':id/actions/resolve')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión del caso' })
  @ApiOperation({
    summary: 'Resolver la impugnación: confirmar, cambiar por una más leve o revocar',
  })
  async resolve(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: ResolveBody,
  ): Promise<void> {
    await this.reviews.resolve(
      principal,
      meta,
      { id, version: versionFromIfMatch(version) },
      input,
    );
  }

  @Post(':id/documents/:document/download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Abrir un documento del caso impugnado' })
  @ZodResponse({ status: HttpStatus.OK, type: LinkResponse, description: 'Enlace temporal' })
  async document(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('document', new ParseEnumPipe(disciplinaryDocumentSchema.enum))
    document: DisciplinaryDocument,
  ): Promise<LinkResponse> {
    return this.reviews.documentLink(principal, meta, { id, document });
  }

  @Post(':id/evidence/:evidenceId/download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Abrir una prueba del caso impugnado' })
  @ZodResponse({ status: HttpStatus.OK, type: LinkResponse, description: 'Enlace temporal' })
  async evidence(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('evidenceId', UUID) evidenceId: string,
  ): Promise<LinkResponse> {
    return this.reviews.evidenceLink(principal, meta, { id, evidenceId });
  }
}
