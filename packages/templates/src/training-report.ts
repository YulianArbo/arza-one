import { facts, table } from './quality-documents.js';

// Cuerpo del Informe de capacitación (B53). El encabezado y el pie los pone Gotenberg
// (institutional.ts). Todo lo que escribió una persona va escapado.

type Lines = readonly (readonly [string, string])[];

export interface TrainingReportDocument {
  readonly facts: Lines;
  readonly results: Lines;
  readonly people: {
    readonly head: readonly string[];
    readonly rows: readonly (readonly string[])[];
  };
  readonly questions: Lines;
  readonly supports: Lines;
  readonly closing: Lines;
}

/** Título y datos en la misma hoja: el título nunca queda solo al final de una. */
function part(title: string, lines: Lines): string {
  return `<section style="break-inside:avoid"><h2>${title}</h2>${facts(lines)}</section>`;
}

/** Datos, resultados, personas, preguntas, soportes y observaciones, para printPage. */
export function trainingReportBody(report: TrainingReportDocument): string {
  return [
    part('1. Datos de la capacitación', report.facts),
    part('2. Resultados', report.results),
    '<h2>3. Asistencia y calificación</h2>',
    table(report.people.head, report.people.rows, 'La capacitación no tiene personas convocadas.'),
    '<h2>4. Adherencia por pregunta</h2>',
    table(['Pregunta', 'Aciertos en el último intento'], report.questions, 'Sin preguntas.'),
    part('5. Soportes', report.supports),
    part('6. Observaciones y elaboración', report.closing),
  ].join('');
}
