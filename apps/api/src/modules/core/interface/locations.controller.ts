import { Controller, Get, HttpStatus, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  municipalityCodeSchema,
  municipalityListResponseSchema,
  neighborhoodListResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { municipalityList, neighborhoodList } from '../application/locations.js';
import { ApiCoreWriteErrors } from './core-openapi.js';

class MunicipalityListResponse extends createZodDto(municipalityListResponseSchema) {}
class NeighborhoodListResponse extends createZodDto(neighborhoodListResponseSchema) {}
class MunicipalityParams extends createZodDto(z.strictObject({ code: municipalityCodeSchema })) {}

/** Banco de ubicaciones para los formularios con dirección. */
@ApiTags('Empresa y organización')
@Controller('v1/locations/municipalities')
@ApiPermissionErrors()
export class LocationsController {
  @RequirePermission('core.parameter.read')
  @Get()
  @ApiOperation({ summary: 'Departamentos y municipios de Colombia (DANE)' })
  @ZodResponse({ status: HttpStatus.OK, type: MunicipalityListResponse, description: 'Lista' })
  municipalities(): MunicipalityListResponse {
    return municipalityList();
  }

  @RequirePermission('core.parameter.read')
  @Get(':code/neighborhoods')
  @ApiOperation({ summary: 'Localidades o comunas y barrios de un municipio' })
  @ZodResponse({ status: HttpStatus.OK, type: NeighborhoodListResponse, description: 'Barrios' })
  @ApiCoreWriteErrors()
  neighborhoods(@Param() params: MunicipalityParams): NeighborhoodListResponse {
    return neighborhoodList(params.code);
  }
}
