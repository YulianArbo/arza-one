import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  appealDisciplinarySchema,
  disciplinaryDocumentSchema,
  downloadLinkResponseSchema,
  ownDisciplinaryListResponseSchema,
  submitDisciplinaryDefenseSchema,
  type DisciplinaryDocument,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { OwnDisciplinaryCases } from '../application/disciplinary-own.js';

class OwnCaseListResponse extends createZodDto(ownDisciplinaryListResponseSchema) {}
class DefenseBody extends createZodDto(submitDisciplinaryDefenseSchema) {}
class AppealBody extends createZodDto(appealDisciplinarySchema) {}
class LinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

// El proceso disciplinario visto por el colaborador (B36; B51, E6.1): su caso desde la citación,
// la confirmación de que la recibió, sus descargos escritos, la impugnación de la decisión (E6.2) y
// la descarga de los documentos y de todas las pruebas. Solo su propio caso; cada consulta y descarga queda registrada.

@ApiTags('Talento Humano')
@Controller('v1/hr/me/disciplinary-cases')
@ApiPermissionErrors()
@RequirePermission('hr.employee.read')
export class MyDisciplineController {
  constructor(@Inject(OwnDisciplinaryCases) private readonly cases: OwnDisciplinaryCases) {}

  @Post('read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mis procesos disciplinarios; la consulta queda registrada' })
  @ZodResponse({ status: HttpStatus.OK, type: OwnCaseListResponse, description: 'Casos' })
  async myCases(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
  ): Promise<OwnCaseListResponse> {
    return { data: await this.cases.mine(principal, meta) };
  }

  @Post(':id/actions/acknowledge')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Confirmar que recibí la citación; desde hoy corre el término' })
  async acknowledge(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<void> {
    await this.cases.acknowledge(principal, meta, id);
  }

  @Post(':id/actions/defense')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Enviar mis descargos por escrito, con mis pruebas' })
  async defend(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Body() input: DefenseBody,
  ): Promise<void> {
    await this.cases.defend(principal, meta, id, input);
  }

  @Post(':id/actions/appeal')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Impugnar la decisión dentro de los cinco días hábiles siguientes' })
  async appeal(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Body() input: AppealBody,
  ): Promise<void> {
    await this.cases.appeal(principal, meta, id, input);
  }

  @Post(':id/documents/:document/download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Abrir un documento de mi proceso disciplinario' })
  @ZodResponse({ status: HttpStatus.OK, type: LinkResponse, description: 'Enlace temporal' })
  async document(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('document', new ParseEnumPipe(disciplinaryDocumentSchema.enum))
    document: DisciplinaryDocument,
  ): Promise<LinkResponse> {
    return this.cases.documentLink(principal, meta, { id, document });
  }

  @Post(':id/evidence/:evidenceId/download-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Abrir una prueba de mi proceso disciplinario' })
  @ZodResponse({ status: HttpStatus.OK, type: LinkResponse, description: 'Enlace temporal' })
  async evidence(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Param('evidenceId', UUID) evidenceId: string,
  ): Promise<LinkResponse> {
    return this.cases.evidenceLink(principal, meta, { id, evidenceId });
  }
}
