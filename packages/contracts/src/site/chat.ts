import { z } from 'zod';

import { siteEnumOf, siteIdSchema } from './common.js';

// Chat público del sitio (B49, E7): busca la respuesta en lo que el sitio ya publicó. La IA es
// opcional y solo redacta con ese mismo contenido (decisiones 3 y 4). La conversación no se guarda.

export const SITE_CONTENT_KINDS = {
  project: 'Proyecto',
  news: 'Noticia',
  faq: 'Pregunta frecuente',
  page: 'Página',
} as const;
export type SiteContentKind = keyof typeof SITE_CONTENT_KINDS;

export const siteQuestionSchema = z.strictObject({
  question: z.string().trim().min(5, 'Escriba una pregunta de al menos cinco letras.').max(300),
});

export const siteAnswerSchema = z.object({
  text: z.string().nullable().describe('Respuesta redactada con IA; vacía si la IA no participó'),
  rehearsal: z.boolean().describe('La redactó el modo de ensayo, sin IA'),
  results: z
    .array(
      z.object({
        id: siteIdSchema,
        kind: siteEnumOf(SITE_CONTENT_KINDS),
        slug: z.string(),
        title: z.string(),
        summary: z.string(),
      }),
    )
    .describe('Contenido publicado que responde; vacío si no hay'),
});

export type SiteQuestion = z.infer<typeof siteQuestionSchema>;
export type SiteAnswer = z.infer<typeof siteAnswerSchema>;
