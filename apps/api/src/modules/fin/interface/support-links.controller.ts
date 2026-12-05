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
import { FinanceSupportLinks } from '../application/support-links.js';

class FinanceLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

/** Enlaces de cinco minutos a los soportes de cada registro; pedirlos queda en la auditoría. */
@ApiTags('Finanzas')
@Controller('v1/finance')
@ApiPermissionErrors()
export class FinanceSupportLinksController {
  constructor(@Inject(FinanceSupportLinks) private readonly supports: FinanceSupportLinks) {}

  @Post('invoices/:id/fiscal-document/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('finance.invoice.read')
  @ApiOperation({ summary: 'Abrir el documento fiscal de una factura' })
  @ZodResponse({ status: HttpStatus.OK, type: FinanceLinkResponse, description: 'Enlace temporal' })
  async invoice(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<FinanceLinkResponse> {
    return this.supports.invoice(principal, meta, id);
  }

  @Post('invoices/:id/credit-notes/:noteId/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('finance.invoice.read')
  @ApiOperation({ summary: 'Abrir el documento de una nota crédito' })
  @ZodResponse({ status: HttpStatus.OK, type: FinanceLinkResponse, description: 'Enlace temporal' })
  async creditNote(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) invoiceId: string,
    @Param('noteId', UUID) id: string,
  ): Promise<FinanceLinkResponse> {
    return this.supports.creditNote(principal, meta, invoiceId, id);
  }

  @Post('invoices/:id/payments/:paymentId/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('finance.invoice.read')
  @ApiOperation({ summary: 'Abrir el soporte de un recaudo' })
  @ZodResponse({ status: HttpStatus.OK, type: FinanceLinkResponse, description: 'Enlace temporal' })
  async payment(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) invoiceId: string,
    @Param('paymentId', UUID) id: string,
  ): Promise<FinanceLinkResponse> {
    return this.supports.payment(principal, meta, invoiceId, id);
  }

  @Post('expenses/:id/support/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('finance.ledger.read')
  @ApiOperation({ summary: 'Abrir el soporte de un gasto' })
  @ZodResponse({ status: HttpStatus.OK, type: FinanceLinkResponse, description: 'Enlace temporal' })
  async expense(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<FinanceLinkResponse> {
    return this.supports.expense(principal, meta, id);
  }
}
