import { escapeHtml } from './notice-email.js';

// Documentos del proceso disciplinario (B51, E6.1, decisión 56): la comunicación formal de
// apertura con la citación a descargos (FT-GTH-001) y la decisión motivada. El texto sigue el
// artículo 115 del Código Sustantivo del Trabajo, modificado por el artículo 7 de la Ley 2466 de
// 2025, y los artículos 62, 112 y 114 del mismo código. Lo aprobó el propietario el 10/12/2026.
// El 13/12/2026 Claude (IA) hizo una revisión jurídica autorizada por el representante legal, que
// asumió el riesgo de no contar con abogado; no es una revisión independiente ni la hizo un
// abogado. Registro: docs/revisiones/B51-revision-legal.md.

export interface DisciplinaryParty {
  readonly name: string;
  readonly document: string;
  readonly position: string;
}

export interface DisciplinaryFaultLine {
  readonly article: string;
  readonly description: string;
}

export interface CitationDocument {
  readonly company: string;
  readonly code: string;
  readonly citedOn: string;
  readonly employee: DisciplinaryParty;
  readonly facts: string;
  readonly faults: readonly DisciplinaryFaultLine[];
  readonly evidence: readonly string[];
  readonly sanctions: readonly string[];
  readonly defenseDays: number;
  readonly hearingOn: string;
  readonly hearingTime: string;
  readonly hearingPlace: string;
  readonly signer: string;
}

export interface DecisionDocument {
  readonly company: string;
  readonly code: string;
  readonly decidedOn: string;
  readonly employee: DisciplinaryParty;
  readonly facts: string;
  readonly citedOn: string;
  readonly hearing: string;
  readonly evidence: readonly string[];
  readonly proven: readonly DisciplinaryFaultLine[];
  readonly reasoning: string;
  /** Lo que se decide, en una frase: «se impone llamado de atención escrito», «se archiva…». */
  readonly outcome: string;
  readonly dismissal: boolean;
  readonly archived: boolean;
  readonly signer: string;
}

export function p(text: string): string {
  return `<p>${escapeHtml(text)}</p>`;
}

export function paragraphs(text: string): string {
  return text
    .split(/\n+/u)
    .filter((line) => line.trim() !== '')
    .map(p)
    .join('');
}

export function list(items: readonly string[], empty: string): string {
  if (items.length === 0) return p(empty);
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

function faultLines(faults: readonly DisciplinaryFaultLine[]): string[] {
  return faults.map((fault) => `${fault.article}: ${fault.description}`);
}

export function addressee(party: DisciplinaryParty): string {
  return [
    `<p><strong>Señor(a) ${escapeHtml(party.name)}</strong><br>`,
    `${escapeHtml(party.document)}<br>${escapeHtml(party.position)}</p>`,
  ].join('');
}

export function signature(signer: string, role: string): string {
  return `<p style="margin-top:36px">${escapeHtml(signer)}<br>${escapeHtml(role)}</p>`;
}

/**
 * Constancia de entrega al colaborador. Si se niega a firmar, la entrega la acreditan dos testigos;
 * la negativa no impide que el documento quede notificado.
 */
export function deliveryRecord(title: string, received: string): string {
  return [
    `<p style="margin-top:28px"><strong>${escapeHtml(title)}</strong>: ${escapeHtml(received)} Fecha ______________ · medio ______________ · firma del colaborador ______________</p>`,
    '<p>Si el colaborador se niega a firmar, dos testigos dejan constancia de que se le entregó: nombre y firma ______________ · nombre y firma ______________</p>',
  ].join('');
}

const RIGHTS = [
  'Ser escuchado y presentar sus descargos, por escrito o verbalmente.',
  'No declarar contra sí mismo (artículo 33 de la Constitución Política).',
  'Si está afiliado a un sindicato, estar acompañado por uno o dos de sus representantes que trabajen en la empresa.',
  'Si tiene una discapacidad, pedir los ajustes razonables que necesite para comunicarse y comprender.',
  'La reserva de este proceso: su información solo la conoce quien debe tramitarlo.',
  'Impugnar la decisión que se tome.',
];

function defenseTerm(doc: CitationDocument): string {
  return [
    '<h2>5. Término para su defensa y diligencia de descargos</h2>',
    p(
      `Usted dispone de ${String(doc.defenseDays)} días hábiles completos, contados desde el día siguiente a la notificación de esta comunicación, para pronunciarse sobre los hechos, controvertir las pruebas y aportar o pedir las que considere necesarias. Ese término nunca es inferior a cinco días.`,
    ),
    p(
      `Lo citamos a la diligencia de descargos el ${doc.hearingOn} a las ${doc.hearingTime}, en ${doc.hearingPlace}. Puede presentar sus descargos por escrito antes de esa fecha, en ARZA ONE › Mi espacio o en físico, o rendirlos verbalmente en la diligencia. De lo que diga verbalmente se levantará un acta que usted podrá leer, corregir y firmar.`,
    ),
  ].join('');
}

/** Traslado de las pruebas: se entregan en copia con la citación. */
function evidenceTransfer(doc: CitationDocument): string {
  return [
    '<h2>3. Pruebas que se le trasladan</h2>',
    list(
      doc.evidence,
      'El proceso no tiene pruebas documentales; se funda en los hechos descritos.',
    ),
    p(
      'Con esta comunicación se le entrega copia de las pruebas listadas. También puede consultarlas y descargarlas en ARZA ONE › Mi espacio.',
    ),
  ].join('');
}

/** Comunicación formal de apertura y citación a descargos (FT-GTH-001). */
export function citationBody(doc: CitationDocument): string {
  return [
    p(`${doc.citedOn}. Proceso ${doc.code}.`),
    addressee(doc.employee),
    '<p><strong>Asunto: Comunicación de apertura de proceso disciplinario y citación a diligencia de descargos.</strong></p>',
    p(
      `En cumplimiento del artículo 115 del Código Sustantivo del Trabajo, modificado por el artículo 7 de la Ley 2466 de 2025, y del Reglamento Interno de Trabajo de ${doc.company}, le comunicamos formalmente la apertura de un proceso disciplinario por los hechos, conductas u omisiones que se describen a continuación.`,
    ),
    '<h2>1. Hechos, conductas u omisiones</h2>',
    paragraphs(doc.facts),
    '<h2>2. Faltas del Reglamento que presuntamente se configuran</h2>',
    list(faultLines(doc.faults), 'Sin faltas imputadas.'),
    p(
      'Esta calificación es provisional: puede cambiar o desaparecer según su defensa y las pruebas.',
    ),
    evidenceTransfer(doc),
    '<h2>4. Sanciones que el Reglamento prevé para esas faltas</h2>',
    list(doc.sanctions, 'Ninguna.'),
    p(
      'No se ha tomado ninguna decisión. Se presume su inocencia y toda duda se resolverá a su favor.',
    ),
    defenseTerm(doc),
    '<h2>6. Sus derechos</h2>',
    list(RIGHTS, ''),
    '<h2>7. Si no se presenta</h2>',
    p(
      'Si no presenta descargos ni asiste a la diligencia sin justificación, se dejará constancia y el proceso continuará con las pruebas que obran en él. Si justifica su ausencia, la diligencia se programará de nuevo.',
    ),
    signature(doc.signer, `Talento humano · ${doc.company}`),
    deliveryRecord(
      'Constancia de notificación',
      'Recibí esta comunicación y copia de las pruebas listadas.',
    ),
  ].join('');
}

function decisionOutcome(doc: DecisionDocument): string {
  if (doc.archived) {
    return [
      p(
        'Los hechos no quedaron probados o no constituyen falta del Reglamento. Se archiva el proceso sin anotación alguna en su historia laboral.',
      ),
    ].join('');
  }
  return [
    '<h2>Faltas probadas</h2>',
    list(faultLines(doc.proven), ''),
    `<p><strong>Decisión:</strong> ${escapeHtml(doc.outcome)}</p>`,
    doc.dismissal
      ? p(
          'Las faltas probadas constituyen justa causa para terminar el contrato de trabajo por parte del empleador, según el literal A del artículo 62 del Código Sustantivo del Trabajo y el Reglamento Interno de Trabajo. Conforme al parágrafo de ese artículo, esta es la causal de la terminación; después no podrán alegarse motivos distintos.',
        )
      : '',
    '<h2>Impugnación</h2>',
    p(
      'Puede impugnar esta decisión por escrito dentro de los cinco (5) días hábiles siguientes a su notificación, ante Talento humano. La resolverá una persona distinta de quien la tomó.',
    ),
    // Decisión del representante legal del 13/12/2026: el despido produce efectos desde su
    // notificación; las demás sanciones esperan a que se resuelva la impugnación.
    doc.dismissal
      ? p(
          'La terminación produce efectos desde su notificación, aunque usted la impugne. Si la impugnación prospera, la terminación queda sin efecto y se le reintegra a su cargo con el pago de los salarios y prestaciones dejados de recibir.',
        )
      : p('Mientras se resuelve, la sanción no se aplica.'),
  ].join('');
}

/** Decisión motivada del proceso. */
export function decisionBody(doc: DecisionDocument): string {
  return [
    p(`${doc.decidedOn}. Proceso ${doc.code}.`),
    addressee(doc.employee),
    '<p><strong>Asunto: Decisión del proceso disciplinario.</strong></p>',
    '<h2>Hechos</h2>',
    paragraphs(doc.facts),
    '<h2>Trámite</h2>',
    p(
      `El ${doc.citedOn} se le comunicó la apertura del proceso, con los hechos, las faltas presuntas y las pruebas, y se le dio el término legal para su defensa. ${doc.hearing}`,
    ),
    '<h2>Pruebas</h2>',
    list(doc.evidence, 'El proceso no tuvo pruebas documentales.'),
    '<h2>Valoración de las pruebas, análisis de los descargos y proporcionalidad</h2>',
    paragraphs(doc.reasoning),
    decisionOutcome(doc),
    signature(doc.signer, `Talento humano · ${doc.company}`),
    deliveryRecord('Constancia de notificación', 'Recibí esta decisión.'),
  ].join('');
}
