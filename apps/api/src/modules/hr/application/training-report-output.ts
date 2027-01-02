import {
  REPORTS,
  type ReportDefinition,
  TRAINING_MODALITIES,
  TRAINING_PROGRESS,
  TRAINING_REPORT_STATUS,
  type TrainingReport,
} from '@arza/contracts';
import { printedDate, trainingReportBody, type ReportSection } from '@arza/templates';

import {
  bogotaToday,
  reportColumns,
  type ReportFormat,
  type ReportTable,
} from '../../core/index.js';
import { type PrintedFormat } from '../../doc/index.js';

// El mismo informe en papel y en Excel (B53). Los dos salen de los datos que ve la pantalla.

const HEADERS = [
  'Colaborador',
  'Cargo',
  'Área',
  'Asistió',
  'Última respuesta',
  'Intentos',
  'Nota (%)',
  'Resultado',
] as const;

const TIME = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function moment(iso: string): string {
  const at = new Date(iso);
  return `${printedDate(bogotaToday(at))} ${TIME.format(at)}`;
}

const percent = (value: number | null): string =>
  value === null ? 'Sin datos' : `${String(value)} %`;
const yesNo = (value: boolean): string => (value ? 'Sí' : 'No');

function whenText({ training }: TrainingReport): [string, string] {
  const { modality, due_on, scheduled_on, start_time } = training;
  if (modality === 'self_paced') return ['Plazo', due_on === null ? '—' : printedDate(due_on)];
  const date = scheduled_on === null ? '—' : printedDate(scheduled_on);
  return ['Fecha y hora', `${date} ${start_time ?? ''}`.trim()];
}

function facts(report: TrainingReport): [string, string][] {
  const { training } = report;
  const position = training.owner_position === null ? '' : `, ${training.owner_position}`;
  return [
    ['Estado del informe', TRAINING_REPORT_STATUS[report.status]],
    ['Consecutivo', training.code],
    ['Tema', training.title],
    ['Objetivo', training.objective],
    ['Quién la dictó', `${training.owner.name}${position}`],
    ['Dirigida a', training.audience_text],
    ['Modalidad', TRAINING_MODALITIES[training.modality]],
    whenText(report),
    ['Duración', `${String(training.hours).replace('.', ',')} horas`],
    ['Cuenta como formación de SST', yesNo(training.counts_for_sst)],
  ];
}

function results({ results: all }: TrainingReport): [string, string][] {
  return [
    ['Convocados', String(all.invited)],
    ['Cobertura', `${percent(all.coverage)} (${String(all.covered)} de ${String(all.invited)})`],
    ['Adherencia', `${percent(all.adherence)} (meta: ${percent(all.goal)})`],
    ['Aprobados', String(all.approved)],
    ['Sin responder', String(all.not_answered)],
    ['Conclusión', all.conclusion],
  ];
}

function questions(report: TrainingReport): [string, string][] {
  return report.questions.map(({ prompt, percentage, correct, answered }, index) => [
    `${String(index + 1)}. ${prompt}`,
    percentage === null
      ? 'Sin respuestas'
      : `${percent(percentage)} (${String(correct)} de ${String(answered)})`,
  ]);
}

function supports({ supports: all, training }: TrainingReport): [string, string][] {
  const session: [string, string][] =
    training.modality === 'scheduled'
      ? [['Lista o acta de la sesión', all.has_evidence ? 'Adjunta en ARZA ONE' : 'Sin registrar']]
      : [];
  return [
    ['Material', all.materials.join('; ')],
    ...session,
    ['Cuestionarios respondidos', String(all.submitted_attempts)],
  ];
}

function closing(report: TrainingReport): [string, string][] {
  const closed: [string, string][] =
    report.closed_by === null
      ? []
      : [['Cerrada por', `${report.closed_by}, ${moment(report.generated_at)}`]];
  return [
    ['Observaciones', report.observations ?? 'Sin observaciones.'],
    ['Elaboró', `${report.prepared_by}, con su cuenta de ARZA ONE`],
    ...closed,
  ];
}

function attendedText({ training }: TrainingReport, attended: boolean | null): string {
  if (training.modality === 'self_paced') return 'No aplica';
  return attended === null ? 'Sin registrar' : yesNo(attended);
}

/** La tabla de personas, con las demás partes del informe debajo. */
export function reportTable(report: TrainingReport): ReportTable {
  return {
    columns: reportColumns(HEADERS, {
      'Última respuesta': 'datetime',
      Intentos: 'number',
      'Nota (%)': 'number',
    }),
    rows: report.people.map((one) => [
      one.name,
      one.position,
      one.area,
      attendedText(report, one.attended),
      one.last_answer_at,
      String(one.attempts),
      one.score === null ? null : String(one.score),
      TRAINING_PROGRESS[one.status],
    ]),
    sections: reportSections(report),
  };
}

function reportSections(report: TrainingReport): ReportSection[] {
  return [
    { title: 'Datos de la capacitación', lines: facts(report) },
    { title: 'Resultados', lines: results(report) },
    { title: 'Adherencia por pregunta', lines: questions(report) },
    { title: 'Soportes', lines: supports(report) },
    { title: 'Observaciones y elaboración', lines: closing(report) },
  ];
}

/** El cuerpo del PDF, en el orden del encargo. */
export function reportBody(report: TrainingReport): string {
  return trainingReportBody({
    facts: facts(report),
    results: results(report),
    people: {
      head: HEADERS,
      rows: report.people.map((one) => [
        one.name,
        one.position,
        one.area,
        attendedText(report, one.attended),
        one.last_answer_at === null ? '—' : moment(one.last_answer_at),
        String(one.attempts),
        one.score === null ? '—' : String(one.score),
        TRAINING_PROGRESS[one.status],
      ]),
    },
    questions: questions(report),
    supports: supports(report),
    closing: closing(report),
  });
}

/** Encabezado oficial: el código sale del catálogo de reportes, y la versión, de la Lista Maestra. */
export function reportIdentity(
  format: ReportFormat | null,
  { code, title }: ReportDefinition = REPORTS.internal_training,
): PrintedFormat & { readonly date: string } {
  const pending = 'Por asignar';
  return {
    code: code ?? pending,
    name: title.toUpperCase(),
    version: format?.label ?? pending,
    date: format === null ? pending : printedDate(format.date),
  };
}
