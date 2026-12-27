import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  type StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { masterListQuerySchema, masterListResponseSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import type { AppAbility } from '../../../platform/access/ability.js';
import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiExcelFile, excelResponse } from '../../../platform/http/excel-file.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { MasterListUseCase } from '../application/master-list.js';

class MasterListQuery extends createZodDto(masterListQuerySchema) {}
class MasterListResponse extends createZodDto(masterListResponseSchema) {}

/** Listado Maestro en línea (M03, B19; RE-SGC-001). */
@ApiTags('Documentos')
@Controller('v1/master-list')
@ApiPermissionErrors()
export class MasterListController {
  constructor(@Inject(MasterListUseCase) private readonly masterList: MasterListUseCase) {}

  @RequirePermission('doc.document.read')
  @Get()
  @ApiOperation({
    summary: 'Consultar el Listado Maestro',
    description:
      'Documentos del SGC con código, nombre, tipo, proceso, versión, fecha, estado y responsable. Por defecto, los vigentes.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: MasterListResponse, description: 'Listado' })
  async list(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Query() query: MasterListQuery,
  ): Promise<MasterListResponse> {
    return this.masterList.list(principal, ability, query);
  }

  @RequirePermission('doc.export')
  @Post('export')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Exportar el Listado Maestro a Excel',
    description: 'Con los mismos filtros. La exportación queda en la auditoría.',
  })
  @ApiExcelFile()
  async export(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Body() query: MasterListQuery,
    @Meta() meta: RequestMeta,
  ): Promise<StreamableFile> {
    return excelResponse(await this.masterList.export(principal, ability, query, meta));
  }
}
