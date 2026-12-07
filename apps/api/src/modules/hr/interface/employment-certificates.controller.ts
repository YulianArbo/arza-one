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
import {
  employmentCertificateDecisionSchema,
  employmentCertificateListSchema,
  employmentCertificateRequestSchema,
  downloadLinkResponseSchema,
  issueEmploymentCertificateSchema,
  hrCreatedResponseSchema,
} from '@arza/contracts';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { hasUnconditionalPermission, type AppAbility } from '../../../platform/access/ability.js';
import { CurrentAbility } from '../../../platform/access/authorizer.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { EmploymentCertificates } from '../application/employment-certificates.js';

class CertificatesResponse extends createZodDto(employmentCertificateListSchema) {}
class CertificateRequestBody extends createZodDto(employmentCertificateRequestSchema) {}
class CertificateDecisionBody extends createZodDto(employmentCertificateDecisionSchema) {}
class IssueCertificateBody extends createZodDto(issueEmploymentCertificateSchema) {}
class RequestedCertificate extends createZodDto(hrCreatedResponseSchema) {}
class CertificateLink extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });

@ApiTags('Talento Humano')
@Controller('v1/hr')
@ApiPermissionErrors()
export class EmploymentCertificatesController {
  constructor(
    @Inject(EmploymentCertificates) private readonly certificates: EmploymentCertificates,
  ) {}

  @Get('me/certificates')
  @RequirePermission('hr.employee.read')
  @ZodResponse({
    status: HttpStatus.OK,
    type: CertificatesResponse,
    description: 'Certificados propios',
  })
  async mine(@CurrentPrincipal() principal: Principal): Promise<CertificatesResponse> {
    return this.certificates.list(principal);
  }

  @Post('me/certificates')
  @RequirePermission('hr.employee.read')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: RequestedCertificate,
    description: 'Certificado solicitado',
  })
  async request(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Body() body: CertificateRequestBody,
  ): Promise<RequestedCertificate> {
    return { id: await this.certificates.request(principal, meta, body.include_salary) };
  }

  @Get('employees/:id/certificates')
  @RequirePermission('hr.employee.manage')
  @ZodResponse({
    status: HttpStatus.OK,
    type: CertificatesResponse,
    description: 'Certificados del colaborador',
  })
  async list(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Param('id', UUID) employeeId: string,
  ): Promise<CertificatesResponse> {
    if (!hasUnconditionalPermission(ability, 'hr.file.read')) throw permissionDenied();
    return this.certificates.list(principal, employeeId);
  }

  @Post('employees/:id/certificates')
  @RequirePermission('hr.employee.manage')
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: RequestedCertificate,
    description: 'Certificado expedido sin solicitud, también al personal retirado',
  })
  async issue(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Body() body: IssueCertificateBody,
  ): Promise<RequestedCertificate> {
    if (!hasUnconditionalPermission(ability, 'hr.file.read')) throw permissionDenied();
    const mayReadSalary = hasUnconditionalPermission(ability, 'hr.salary.read');
    return {
      id: await this.certificates.issue(principal, meta, { employeeId, mayReadSalary }, body),
    };
  }

  @Post('employees/:id/certificates/:requestId/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.manage')
  @ZodResponse({
    status: HttpStatus.OK,
    type: CertificateLink,
    description: 'Descarga privada del certificado desde la ficha',
  })
  async staffDownload(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('requestId', UUID) id: string,
  ): Promise<CertificateLink> {
    if (!hasUnconditionalPermission(ability, 'hr.file.read')) throw permissionDenied();
    return this.certificates.staffDownload(
      principal,
      meta,
      { employeeId, id },
      hasUnconditionalPermission(ability, 'hr.salary.read'),
    );
  }

  @Post('employees/:id/certificates/:requestId/actions/decide')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.manage')
  @ApiHeader({ name: 'If-Match', required: true, description: 'Versión de la solicitud' })
  async decide(
    @CurrentPrincipal() principal: Principal,
    @CurrentAbility() ability: AppAbility,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) employeeId: string,
    @Param('requestId', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() body: CertificateDecisionBody,
  ): Promise<void> {
    if (!hasUnconditionalPermission(ability, 'hr.file.read')) throw permissionDenied();
    await this.certificates.decide(
      principal,
      meta,
      { employeeId, id, version: versionFromIfMatch(version) },
      {
        issue: body.decision === 'issue',
        mayReadSalary: hasUnconditionalPermission(ability, 'hr.salary.read'),
      },
    );
  }

  @Post('me/certificates/:id/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ZodResponse({
    status: HttpStatus.OK,
    type: CertificateLink,
    description: 'Descarga privada del certificado',
  })
  async download(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<CertificateLink> {
    return this.certificates.download(principal, meta, id);
  }
}
