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
  Patch,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  courseEnrollmentListResponseSchema,
  courseOfferListResponseSchema,
  createCourseOfferSchema,
  createTrainingPartnerSchema,
  downloadLinkResponseSchema,
  enrollmentReasonSchema,
  hrCreatedResponseSchema,
  trainingPartnerListResponseSchema,
  updateTrainingPartnerSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { CourseOffers } from '../application/course-offers.js';
import { CourseEnrollments } from '../application/course-enrollments.js';
import { TrainingPartners } from '../application/training-partners.js';
import { WellbeingLinks } from '../application/wellbeing-links.js';

class HrCourseOffersResponse extends createZodDto(courseOfferListResponseSchema) {}
class HrCreateCourseBody extends createZodDto(createCourseOfferSchema) {}
class HrCourseEnrollmentsResponse extends createZodDto(courseEnrollmentListResponseSchema) {}
class HrEnrollmentReasonBody extends createZodDto(enrollmentReasonSchema) {}
class HrTrainingPartnersResponse extends createZodDto(trainingPartnerListResponseSchema) {}
class HrCreatePartnerBody extends createZodDto(createTrainingPartnerSchema) {}
class HrUpdatePartnerBody extends createZodDto(updateTrainingPartnerSchema) {}
class HrWellbeingCreatedResponse extends createZodDto(hrCreatedResponseSchema) {}
class HrWellbeingLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// Cursos de entidades aliadas, sus inscripciones y las entidades (B53): los gestiona Talento
// humano.

@ApiTags('Talento Humano')
@Controller('v1/hr')
@ApiPermissionErrors()
export class CoursesController {
  constructor(
    @Inject(CourseOffers) private readonly courses: CourseOffers,
    @Inject(CourseEnrollments) private readonly enrollments: CourseEnrollments,
    @Inject(TrainingPartners) private readonly partners: TrainingPartners,
    @Inject(WellbeingLinks) private readonly links: WellbeingLinks,
  ) {}

  @Get('course-offers')
  @RequirePermission('hr.training.manage')
  @ApiOperation({ summary: 'Consultar los cursos publicados y cerrados' })
  @ZodResponse({ status: HttpStatus.OK, type: HrCourseOffersResponse, description: 'Cursos' })
  async courseList(@CurrentPrincipal() principal: Principal): Promise<HrCourseOffersResponse> {
    return { data: await this.courses.list(principal) };
  }

  @Post('course-offers')
  @RequirePermission('hr.training.manage')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Publicar un curso de una entidad aliada' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: HrWellbeingCreatedResponse,
    description: 'Publicado',
  })
  async createCourse(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: HrCreateCourseBody,
  ): Promise<HrWellbeingCreatedResponse> {
    return { id: await this.courses.create(principal, meta, idempotencyKeyFrom(key), input) };
  }

  @Post('course-offers/:id/actions/close')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.training.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cerrar un curso a nuevas inscripciones' })
  async closeCourse(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.courses.close(principal, meta, target);
  }

  @Get('course-enrollments')
  @RequirePermission('hr.training.manage')
  @ApiOperation({ summary: 'Consultar las inscripciones a cursos' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrCourseEnrollmentsResponse,
    description: 'Inscripciones',
  })
  async enrollmentList(
    @CurrentPrincipal() principal: Principal,
  ): Promise<HrCourseEnrollmentsResponse> {
    return { data: await this.enrollments.list(principal) };
  }

  @Post('course-enrollments/:id/actions/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.training.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Confirmar una inscripción' })
  async confirm(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.enrollments.confirm(principal, meta, target);
  }

  @Post('course-enrollments/:id/actions/reject')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.training.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Rechazar una inscripción con su motivo; devuelve el cupo' })
  async reject(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrEnrollmentReasonBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.enrollments.reject(principal, meta, target, input.reason);
  }

  @Post('course-enrollments/:id/actions/approve')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.training.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Aprobar el certificado y dar el curso por terminado' })
  async approve(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.enrollments.approve(principal, meta, target);
  }

  @Post('course-enrollments/:id/actions/return')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.training.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Devolver el certificado con su motivo' })
  async returnCertificate(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrEnrollmentReasonBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.enrollments.returnCertificate(principal, meta, target, input.reason);
  }

  @Post('course-enrollments/:id/certificate/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.training.manage')
  @ApiOperation({ summary: 'Abrir el certificado de una inscripción' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrWellbeingLinkResponse,
    description: 'Enlace temporal',
  })
  async certificate(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrWellbeingLinkResponse> {
    return this.links.certificate(principal, meta, id);
  }

  @Get('training-partners')
  @RequirePermission('hr.training.manage')
  @ApiOperation({ summary: 'Consultar las entidades aliadas' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrTrainingPartnersResponse,
    description: 'Entidades',
  })
  async partnerList(@CurrentPrincipal() principal: Principal): Promise<HrTrainingPartnersResponse> {
    return { data: await this.partners.list(principal) };
  }

  @Post('training-partners')
  @RequirePermission('hr.training.manage')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Agregar una entidad a partir de un tercero registrado' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: HrWellbeingCreatedResponse,
    description: 'Agregada',
  })
  async createPartner(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Headers('idempotency-key') key: string | undefined,
    @Body() input: HrCreatePartnerBody,
  ): Promise<HrWellbeingCreatedResponse> {
    return { id: await this.partners.create(principal, meta, idempotencyKeyFrom(key), input) };
  }

  @Patch('training-partners/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.training.manage')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cambiar el convenio de una entidad' })
  async updatePartner(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrUpdatePartnerBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.partners.update(principal, meta, target, input);
  }

  @Post('training-partners/:id/agreement/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.training.manage')
  @ApiOperation({ summary: 'Abrir el convenio de una entidad' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrWellbeingLinkResponse,
    description: 'Enlace temporal',
  })
  async agreement(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrWellbeingLinkResponse> {
    return this.links.agreement(principal, meta, id);
  }
}
