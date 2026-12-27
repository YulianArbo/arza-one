import { Controller, Get, HttpStatus, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { laborContractListQuerySchema, laborContractListResponseSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { LaborContracts } from '../application/labor-contracts.js';

class LaborContractListQuery extends createZodDto(laborContractListQuerySchema) {}
class LaborContractListResponse extends createZodDto(laborContractListResponseSchema) {}

@ApiTags('Talento Humano')
@Controller('v1/hr/contracts')
@ApiPermissionErrors()
export class LaborContractsController {
  constructor(@Inject(LaborContracts) private readonly contracts: LaborContracts) {}

  @Get()
  @RequirePermission('hr.contract.read')
  @ApiOperation({
    summary: 'Consultar los contratos laborales con sus prórrogas y otrosíes',
    description: 'Solo la Dirección y Talento Humano. No incluye salarios.',
  })
  @ZodResponse({
    status: HttpStatus.OK,
    type: LaborContractListResponse,
    description: 'Contratos laborales',
  })
  async list(
    @CurrentPrincipal() principal: Principal,
    @Query() query: LaborContractListQuery,
  ): Promise<LaborContractListResponse> {
    return this.contracts.list(principal, query);
  }
}
