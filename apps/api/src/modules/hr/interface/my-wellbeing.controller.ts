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
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  attachCertificateSchema,
  boardPostListResponseSchema,
  downloadLinkResponseSchema,
  hrCreatedResponseSchema,
  openCourseListResponseSchema,
  ownActivityListResponseSchema,
  ownEnrollmentListResponseSchema,
} from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePermission } from '../../../platform/access/access.decorators.js';
import { CurrentPrincipal, type Principal } from '../../../platform/access/principal.js';
import { ApiIdempotencyKey, idempotencyKeyFrom } from '../../../platform/http/idempotency-key.js';
import { versionFromIfMatch } from '../../../platform/http/if-match.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiPermissionErrors } from '../../../platform/openapi/api-common-errors.js';
import { MyWellbeing } from '../application/my-wellbeing.js';
import { CourseOffers } from '../application/course-offers.js';
import { MyCourses } from '../application/my-courses.js';
import { WellbeingLinks } from '../application/wellbeing-links.js';

class HrBoardResponse extends createZodDto(boardPostListResponseSchema) {}
class HrOwnActivitiesResponse extends createZodDto(ownActivityListResponseSchema) {}
class HrOpenCoursesResponse extends createZodDto(openCourseListResponseSchema) {}
class HrOwnEnrollmentsResponse extends createZodDto(ownEnrollmentListResponseSchema) {}
class HrCertificateBody extends createZodDto(attachCertificateSchema) {}
class HrWellbeingCreatedResponse extends createZodDto(hrCreatedResponseSchema) {}
class HrWellbeingLinkResponse extends createZodDto(downloadLinkResponseSchema) {}
const UUID = new ParseUUIDPipe({ version: '7' });
const IF_MATCH = { name: 'If-Match', required: true, description: 'Versión del registro' };

// Bienestar y formación de cada colaborador (B53): la cartelera vigente, los cursos abiertos y lo
// suyo. La persona sale siempre de la sesión.

@ApiTags('Talento Humano')
@Controller('v1/hr/me/wellbeing')
@ApiPermissionErrors()
export class MyWellbeingController {
  constructor(
    @Inject(MyWellbeing) private readonly wellbeing: MyWellbeing,
    @Inject(CourseOffers) private readonly offers: CourseOffers,
    @Inject(MyCourses) private readonly courses: MyCourses,
    @Inject(WellbeingLinks) private readonly links: WellbeingLinks,
  ) {}

  @Get('board')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar la cartelera vigente' })
  @ZodResponse({ status: HttpStatus.OK, type: HrBoardResponse, description: 'Cartelera' })
  async board(@CurrentPrincipal() principal: Principal): Promise<HrBoardResponse> {
    return { data: await this.wellbeing.board(principal) };
  }

  @Post('board/:id/image/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Abrir la imagen de una publicación vigente' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrWellbeingLinkResponse,
    description: 'Enlace temporal',
  })
  async image(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrWellbeingLinkResponse> {
    return this.links.image(principal, meta, id, true);
  }

  @Get('activities')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar las actividades en las que se inscribió' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrOwnActivitiesResponse,
    description: 'Mis actividades',
  })
  async activities(@CurrentPrincipal() principal: Principal): Promise<HrOwnActivitiesResponse> {
    return { data: await this.wellbeing.activities(principal) };
  }

  @Post('activities/:id/actions/join')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Decir que asistirá a una actividad; repetirlo no toma otro cupo' })
  async join(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<void> {
    await this.wellbeing.join(principal, meta, id);
  }

  @Post('activities/:id/actions/leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Cancelar su asistencia y devolver el cupo' })
  async leave(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<void> {
    await this.wellbeing.leave(principal, meta, id);
  }

  @Get('courses')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar los cursos abiertos' })
  @ZodResponse({ status: HttpStatus.OK, type: HrOpenCoursesResponse, description: 'Cursos' })
  async openCourses(@CurrentPrincipal() principal: Principal): Promise<HrOpenCoursesResponse> {
    return { data: await this.offers.open(principal) };
  }

  @Post('courses/:id/actions/enroll')
  @RequirePermission('hr.employee.read')
  @ApiIdempotencyKey()
  @ApiOperation({ summary: 'Inscribirse, o decir que ya se inscribió en la entidad' })
  @ZodResponse({
    status: HttpStatus.CREATED,
    type: HrWellbeingCreatedResponse,
    description: 'Inscripción',
  })
  async enroll(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('idempotency-key') key: string | undefined,
  ): Promise<HrWellbeingCreatedResponse> {
    return { id: await this.courses.enroll(principal, meta, idempotencyKeyFrom(key), id) };
  }

  @Get('enrollments')
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Consultar sus inscripciones' })
  @ZodResponse({ status: HttpStatus.OK, type: HrOwnEnrollmentsResponse, description: 'Mis cursos' })
  async enrollments(@CurrentPrincipal() principal: Principal): Promise<HrOwnEnrollmentsResponse> {
    return { data: await this.courses.list(principal) };
  }

  @Post('enrollments/:id/actions/certificate')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Adjuntar el certificado del curso' })
  async certificate(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
    @Body() input: HrCertificateBody,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.courses.attachCertificate(principal, meta, target, input.file_id);
  }

  @Post('enrollments/:id/actions/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('hr.employee.read')
  @ApiHeader(IF_MATCH)
  @ApiOperation({ summary: 'Cancelar su inscripción y devolver el cupo' })
  async cancel(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
    @Headers('if-match') version: string | undefined,
  ): Promise<void> {
    const target = { id, version: versionFromIfMatch(version) };
    await this.courses.cancel(principal, meta, target);
  }

  @Post('enrollments/:id/certificate/download-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('hr.employee.read')
  @ApiOperation({ summary: 'Abrir su propio certificado' })
  @ZodResponse({
    status: HttpStatus.OK,
    type: HrWellbeingLinkResponse,
    description: 'Enlace temporal',
  })
  async ownCertificate(
    @CurrentPrincipal() principal: Principal,
    @Meta() meta: RequestMeta,
    @Param('id', UUID) id: string,
  ): Promise<HrWellbeingLinkResponse> {
    return this.links.ownCertificate(principal, meta, id);
  }
}
