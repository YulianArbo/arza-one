import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { downloadLinkResponseSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { PurchaseSupportLinks } from '../application/support-links.js';

class PurchaseLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

/** Enlaces de cinco minutos a los soportes de cada registro; pedirlos queda en la auditoría. */
@ApiTags('Compras')
@Controller('v1')
@ApiPermissionErrors()
export class PurchaseSupportLinksController {
  constructor(@Inject(PurchaseSupportLinks) private readonly supports: PurchaseSupportLinks) {}

  @Post('purchase-quotes/:id/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('purchase.read')
  @ApiOperation({ summary: 'Abrir una cotización de proveedor' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: PurchaseLinkResponse,
    description: 'Enlace temporal',
  })
  async quote(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<PurchaseLinkResponse> {
    return this.supports.quote(principal, meta, id);
  }

  @Post('travel-expenses/:id/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('purchase.read')
  @ApiOperation({ summary: 'Abrir el soporte de un gasto de viaje' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: PurchaseLinkResponse,
    description: 'Enlace temporal',
  })
  async travelExpense(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<PurchaseLinkResponse> {
    return this.supports.travelExpense(principal, meta, id);
  }
}
