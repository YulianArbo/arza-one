import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { siteAnswerSchema, siteQuestionSchema } from '@arza/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '../../../platform/access/access.decorators.js';
import { Meta, type RequestMeta } from '../../../platform/http/request-meta.js';
import { ApiCommonErrors } from '../../../platform/openapi/api-common-errors.js';
import { SiteChat } from '../application/site-chat.js';

class SiteQuestionBody extends createZodDto(siteQuestionSchema) {}
class SiteAnswerResponse extends createZodDto(siteAnswerSchema) {}

/** Preguntas por minuto desde la misma dirección (B49, E7, decisión 5). */
const QUESTION_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

/**
 * Chat público del sitio (B49, E7), sin sesión. La pregunta va en el cuerpo, nunca en la dirección:
 * así no queda en los registros.
 */
@ApiTags('Sitio público')
@Controller('v1/public/chat')
@Public()
@ApiCommonErrors()
export class SiteChatController {
  constructor(@Inject(SiteChat) private readonly chat: SiteChat) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle(QUESTION_THROTTLE)
  @ApiOperation({
    summary: 'Preguntar en el sitio',
    description: 'Responde solo con contenido publicado. No guarda la pregunta ni la respuesta.',
  })
  @ZodResponse({ status: HttpStatus.OK, type: SiteAnswerResponse, description: 'Respuesta' })
  async ask(
    @Body() body: SiteQuestionBody,
    @Meta() meta: RequestMeta,
  ): Promise<SiteAnswerResponse> {
    return this.chat.ask(body.question, meta);
  }
}
