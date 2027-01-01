'use client';

import {
  TRAINING_MODALITIES,
  TRAINING_REPORT_STATUS,
  type TrainingReportResponse,
} from '@arza/contracts';
import { Badge, FactList } from '@arza/ui';
import type { JSX } from 'react';

import { plainRow, RecordTable } from '../../components/record-table';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { HrBlock, HrNote } from '../hr/hr-block';
import { hoursText } from '../wellbeing/wellbeing-parts';
import { ownerText, ProgressBadge } from './training-parts';

// Partes del informe de una capacitación (B53), en el orden del PDF: encabezado, datos, resultados,
// personas, preguntas y soportes. Todo llega calculado del servidor: aquí no se saca ninguna cifra.

interface ReportProps {
  readonly report: TrainingReportResponse;
}

const PENDING = 'Por asignar';
const percent = (value: number | null, missing: string): string =>
  value === null ? missing : `${String(value)} %`;

export function ReportIdentity({ report }: ReportProps): JSX.Element {
  const { format, status, generated_at: at } = report;
  return (
    <HrBlock
      id="formato"
      title={format.title}
      card
      status={
        <Badge tone={status === 'final' ? 'success' : 'info'}>
          {TRAINING_REPORT_STATUS[status]}
        </Badge>
      }
    >
      <FactList
        facts={[
          { label: 'Proceso', value: format.process },
          { label: 'Código', value: format.code ?? PENDING },
          { label: 'Versión', value: format.version ?? PENDING },
          {
            label: status === 'final' ? 'Cerrado' : 'Cifras a la fecha',
            value: formatDateTime(at),
          },
        ]}
      />
      {status === 'final' ? null : (
        <HrNote>Se llena solo y cambia mientras la capacitación esté abierta.</HrNote>
      )}
    </HrBlock>
  );
}

export function ReportData({ report }: ReportProps): JSX.Element {
  const { training } = report;
  const when =
    training.modality === 'self_paced'
      ? { label: 'Plazo', value: formatDate(training.due_on) }
      : {
          label: 'Fecha',
          value: `${formatDate(training.scheduled_on)}, ${training.start_time ?? ''}`,
        };
  return (
    <HrBlock id="datos" title="Datos" card>
      <p className="max-w-[90ch] wrap-anywhere whitespace-pre-line">{training.objective}</p>
      <FactList
        facts={[
          { label: 'Consecutivo', value: training.code },
          { label: 'Tema', value: training.title },
          { label: 'Quién la dictó', value: ownerText(training) },
          { label: 'A quién va dirigida', value: training.audience_text },
          { label: 'Modalidad', value: TRAINING_MODALITIES[training.modality] },
          when,
          { label: 'Duración', value: hoursText(training.hours) },
        ]}
      />
    </HrBlock>
  );
}

export function ReportResults({ report }: ReportProps): JSX.Element {
  const { results } = report;
  return (
    <HrBlock id="resultados" title="Resultados" card>
      <FactList
        facts={[
          {
            label: 'Cobertura',
            value: `${percent(results.coverage, 'Sin convocados')} (${String(results.covered)} de ${String(results.invited)})`,
          },
          { label: 'Adherencia', value: percent(results.adherence, 'Nadie ha respondido') },
          { label: 'Meta de adherencia', value: percent(results.goal, '') },
          { label: 'Aprobaron', value: String(results.approved) },
          { label: 'Sin responder', value: String(results.not_answered) },
        ]}
      />
      <p className="max-w-[90ch] font-medium">{results.conclusion}</p>
    </HrBlock>
  );
}

const PEOPLE_HEADERS = [
  'Colaborador',
  'Cargo',
  'Área',
  'Asistió',
  'Última respuesta',
  'Intentos',
  'Nota',
  'Resultado',
];

function attendedText(attended: boolean | null): string {
  if (attended === null) return 'No aplica';
  return attended ? 'Sí' : 'No';
}

function personCells(person: TrainingReportResponse['people'][number]) {
  return [
    person.name,
    person.position,
    person.area,
    attendedText(person.attended),
    person.last_answer_at === null ? 'Sin responder' : formatDateTime(person.last_answer_at),
    String(person.attempts),
    percent(person.score, 'Sin nota'),
    <ProgressBadge key="estado" status={person.status} />,
  ];
}

export function ReportPeople({ report }: ReportProps): JSX.Element {
  return (
    <HrBlock id="personas" title="Asistencia y calificación">
      {report.people.length === 0 ? (
        <p className="text-muted-foreground">No tiene personas convocadas.</p>
      ) : (
        <RecordTable
          label="Resultado de cada persona"
          headers={PEOPLE_HEADERS}
          items={report.people}
          keyOf={(person) => person.employee_id}
          cellsOf={personCells}
          rowOf={(person) => plainRow(PEOPLE_HEADERS, personCells(person))}
        />
      )}
    </HrBlock>
  );
}

const QUESTION_HEADERS = ['Pregunta', 'Respondieron', 'Acertaron', 'Aciertos'];

function questionCells(question: TrainingReportResponse['questions'][number]) {
  const { prompt, answered, correct, percentage } = question;
  return [prompt, String(answered), String(correct), percent(percentage, 'Sin respuestas')];
}

export function ReportQuestions({ report }: ReportProps): JSX.Element {
  return (
    <HrBlock id="preguntas" title="Adherencia por pregunta">
      <HrNote>
        Cuenta una vez a cada persona, con su último intento. Las de menos aciertos son lo que
        conviene reforzar.
      </HrNote>
      <RecordTable
        label="Aciertos de cada pregunta"
        headers={QUESTION_HEADERS}
        items={report.questions.map((question, index) => ({ question, index }))}
        keyOf={({ index }) => String(index)}
        cellsOf={({ question }) => questionCells(question)}
        rowOf={({ question }) => plainRow(QUESTION_HEADERS, questionCells(question))}
      />
    </HrBlock>
  );
}

export function ReportSupports({ report }: ReportProps): JSX.Element {
  const { supports, training, prepared_by: author, closed_by: closer } = report;
  const isSession = training.modality === 'scheduled';
  return (
    <HrBlock id="soportes" title="Soportes" card>
      <FactList
        facts={[
          { label: 'Material', value: supports.materials.join(', ') },
          ...(isSession
            ? [
                {
                  label: 'Lista o acta de la sesión',
                  value: supports.has_evidence ? 'Adjunta' : 'Sin adjuntar',
                },
              ]
            : []),
          { label: 'Cuestionarios enviados', value: String(supports.submitted_attempts) },
          { label: 'Lo elaboró', value: author },
          ...(closer === null ? [] : [{ label: 'Lo cerró', value: closer }]),
        ]}
      />
    </HrBlock>
  );
}
