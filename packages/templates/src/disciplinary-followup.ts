import {
  addressee,
  deliveryRecord,
  list,
  p,
  paragraphs,
  signature,
  type DisciplinaryParty,
} from './disciplinary-documents.js';
import { escapeHtml } from './notice-email.js';

// La respuesta a la impugnación y el memorando de instrucción (B51, E6.2, decisiones 54 a 56). La
// respuesta sigue el artículo 115 del Código Sustantivo del Trabajo, modificado por el artículo 7
// de la Ley 2466 de 2025: la resuelve una persona distinta de quien decidió y nunca agrava la
// sanción. El memorando se funda en la subordinación del artículo 23 del mismo código y no es una
// sanción. Lo aprobó el propietario el 10/12/2026. El 13/12/2026 Claude (IA) hizo una revisión
// jurídica autorizada por el representante legal, que asumió el riesgo de no contar con abogado;
// no es una revisión independiente ni la hizo un abogado. Registro:
// docs/revisiones/B51-revision-legal.md.

export interface ReviewDocument {
  readonly company: string;
  readonly code: string;
  readonly reviewedOn: string;
  readonly employee: DisciplinaryParty;
  readonly decidedOn: string;
  readonly appealedOn: string;
  /** La sanción impugnada, en una frase. */
  readonly appealed: string;
  readonly reasons: string;
  readonly evidence: readonly string[];
  readonly reasoning: string;
  /** La decisión impugnada fue un despido, que produce efectos desde su notificación. */
  readonly dismissal: boolean;
  readonly outcome: 'confirmed' | 'modified' | 'revoked';
  /** La sanción que queda, en una frase; vacía si se revoca. */
  readonly result: string;
  readonly signer: string;
}

export interface MemoDocument {
  readonly company: string;
  readonly code: string;
  readonly issuedOn: string;
  readonly employee: DisciplinaryParty;
  readonly subject: string;
  readonly body: string;
  readonly signer: string;
}

function resolves(doc: ReviewDocument): string {
  if (doc.outcome === 'confirmed') return `Confirmar la decisión impugnada. ${doc.result}`;
  const reinstated = doc.dismissal
    ? ' La terminación queda sin efecto: se le reintegra a su cargo con el pago de los salarios y prestaciones dejados de recibir.'
    : '';
  if (doc.outcome === 'revoked') {
    return `Revocar la decisión impugnada y archivar el proceso, sin anotación alguna en su historia laboral.${reinstated}`;
  }
  return `Modificar la decisión impugnada y, en su lugar, imponer una sanción más leve. ${doc.result}${reinstated}`;
}

function whileAppealed(doc: ReviewDocument): string {
  return doc.dismissal
    ? 'La terminación produjo efectos desde su notificación.'
    : 'Mientras se resolvía, la sanción no se aplicó.';
}

/** Respuesta motivada a la impugnación de la decisión. */
export function reviewBody(doc: ReviewDocument): string {
  return [
    p(`${doc.reviewedOn}. Proceso ${doc.code}.`),
    addressee(doc.employee),
    '<p><strong>Asunto: Respuesta a la impugnación de la decisión del proceso disciplinario.</strong></p>',
    p(
      `El ${doc.appealedOn} usted impugnó la decisión del ${doc.decidedOn}, que dispuso: ${doc.appealed} Conforme al artículo 115 del Código Sustantivo del Trabajo, modificado por el artículo 7 de la Ley 2466 de 2025, y al Reglamento Interno de Trabajo de ${doc.company}, la impugnación la resuelve una persona distinta de quien tomó la decisión. ${whileAppealed(doc)}`,
    ),
    '<h2>Argumentos de la impugnación</h2>',
    paragraphs(doc.reasons),
    '<h2>Pruebas aportadas con la impugnación</h2>',
    list(doc.evidence, 'No aportó pruebas nuevas.'),
    '<h2>Análisis de los argumentos y de las pruebas</h2>',
    paragraphs(doc.reasoning),
    '<h2>Se resuelve</h2>',
    `<p><strong>${escapeHtml(resolves(doc))}</strong></p>`,
    p(
      'Esta respuesta no agrava la sanción impugnada. Con ella termina el trámite del proceso dentro de la empresa; usted conserva el derecho de acudir a la jurisdicción ordinaria laboral.',
    ),
    signature(doc.signer, `Dirección · ${doc.company}`),
    deliveryRecord('Constancia de notificación', 'Recibí esta respuesta.'),
  ].join('');
}

/** Memorando de instrucción: una orientación sobre el trabajo, no una sanción. */
export function memoBody(doc: MemoDocument): string {
  return [
    p(`${doc.issuedOn}. Memorando ${doc.code}.`),
    addressee(doc.employee),
    `<p><strong>Asunto: ${escapeHtml(doc.subject)}</strong></p>`,
    paragraphs(doc.body),
    '<h2>Alcance de este memorando</h2>',
    p(
      'Este memorando es una instrucción u orientación sobre la forma de realizar su trabajo, dada en ejercicio de la subordinación que reconoce el artículo 23 del Código Sustantivo del Trabajo. No es una sanción disciplinaria: no le imputa una falta, no se anota como sanción en su historia laboral y no cuenta como sanción anterior.',
    ),
    p(
      'Si la empresa llegara a considerar que una conducta suya constituye una falta, lo hará únicamente mediante el proceso disciplinario del artículo 115 del mismo código, con todas sus garantías.',
    ),
    '<h2>Su respuesta</h2>',
    p(
      'Puede confirmar la lectura y responder por escrito en ARZA ONE › Mi espacio. Su respuesta quedará unida a este memorando.',
    ),
    signature(doc.signer, `Talento humano · ${doc.company}`),
    deliveryRecord('Constancia de lectura', 'Recibí y leí este memorando.'),
  ].join('');
}
