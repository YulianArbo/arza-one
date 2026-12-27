import { Controller, Get, HttpStatus, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  referenceListParamsSchema,
  referenceListQuerySchema,
  referenceListResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { searchReferenceList } from '../application/reference-lists.js';

class ReferenceListParams extends createZodDto(referenceListParamsSchema) {}
class ReferenceListQuery extends createZodDto(referenceListQuerySchema) {}
class ReferenceListResponse extends createZodDto(referenceListResponseSchema) {}

/** Instituciones, programas y ocupaciones oficiales que se sugieren mientras se escribe. */
@ApiTags('Empresa y organización')
@Controller('v1/reference-lists')
@ApiPermissionErrors()
export class ReferenceListsController {
  @RequirePermission('core.parameter.read')
  @Get(':list')
  @ApiOperation({ summary: 'Buscar en una lista oficial de instituciones, programas o cargos' })
  @ZodResponse({ status: HttpStatus.OK, type: ReferenceListResponse, description: 'Sugerencias' })
  search(
    @Param() params: ReferenceListParams,
    @Query() query: ReferenceListQuery,
  ): ReferenceListResponse {
    return searchReferenceList(params.list, query.q);
  }
}
