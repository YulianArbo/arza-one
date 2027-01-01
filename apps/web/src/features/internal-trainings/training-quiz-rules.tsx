'use client';

import {
  quizRulesSchema,
  type InternalTrainingDetail,
  type QuizRules,
  type SaveInternalTraining,
} from '@arza/contracts';
import { FactList } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { minutesText } from '../breaks/break-time';
import { HrBlock } from '../hr/hr-block';
import { HrDialogForm, optionsOf } from '../hr/hr-dialog';
import type { HrField } from '../hr/hr-form';
import { TRAININGS } from './training-access';

// Reglas del cuestionario (B53): con qué nota se aprueba, intentos, tiempo y meta del grupo.

const YES_NO = { yes: 'Sí', no: 'No' };
const yesNo = (value: boolean): string => (value ? 'yes' : 'no');

function numberFields(quiz: QuizRules): HrField[] {
  const field = (key: keyof QuizRules, label: string, hint?: string): HrField => ({
    key,
    label,
    hint,
    type: 'number',
    value: String(quiz[key] ?? ''),
  });
  return [
    field('pass_score', 'Nota para aprobar, en %'),
    field('max_attempts', 'Intentos por persona (vacío si no tienen límite)'),
    field(
      'time_limit_minutes',
      'Minutos para responder (vacío si no tiene límite)',
      'Al acabarse el tiempo, se envía lo que la persona alcanzó a responder.',
    ),
    field(
      'adherence_goal',
      'Meta de adherencia del grupo, en %',
      'Es el promedio de la mejor nota de quienes respondieron.',
    ),
  ];
}

function ruleFields(quiz: QuizRules): HrField[] {
  return [
    ...numberFields(quiz),
    {
      key: 'shuffle',
      label: '¿Cambiar el orden para cada persona?',
      options: optionsOf(YES_NO),
      value: yesNo(quiz.shuffle),
    },
    {
      key: 'show_answers',
      label: '¿Mostrar las respuestas correctas?',
      options: optionsOf(YES_NO),
      value: yesNo(quiz.show_answers),
      hint: 'Las ve quien aprueba; los demás, cuando usted cierre la capacitación.',
    },
  ];
}

const numberOrNull = (value = ''): number | null => (value.trim() === '' ? null : Number(value));

function rulesBody(values: Record<string, string>): object {
  return {
    pass_score: numberOrNull(values['pass_score']),
    max_attempts: numberOrNull(values['max_attempts']),
    time_limit_minutes: numberOrNull(values['time_limit_minutes']),
    adherence_goal: numberOrNull(values['adherence_goal']),
    shuffle: values['shuffle'] === '' ? undefined : values['shuffle'] === 'yes',
    show_answers: values['show_answers'] === '' ? undefined : values['show_answers'] === 'yes',
  };
}

/** Las reglas viajan con los demás datos de la capacitación, que aquí no cambian. */
function withRules(training: InternalTrainingDetail, quiz: QuizRules): SaveInternalTraining {
  const { title, objective, hours, modality, mandatory, audience, area, employee_ids } = training;
  const { due_on, scheduled_on, start_time, place, meeting_url, counts_for_sst } = training;
  return {
    ...{ title, objective, hours, mandatory, audience, employee_ids, counts_for_sst },
    ...{ modality, due_on, scheduled_on, start_time, place, meeting_url },
    area_id: area?.id ?? null,
    quiz,
  };
}

function ChangeRules({ training }: { readonly training: InternalTrainingDetail }): JSX.Element {
  const api = useApiClient();
  const { id, version, quiz } = training;
  return (
    <HrDialogForm
      allowed
      variant="outline"
      label="Cambiar reglas"
      title="Cambiar las reglas del cuestionario"
      description="Una vez publicada la capacitación, ya no cambian."
      fields={ruleFields(quiz)}
      schema={quizRulesSchema}
      prepare={rulesBody}
      run={(rules, csrfToken) =>
        api.patch(`${TRAININGS}/${id}`, { body: withRules(training, rules), csrfToken, version })
      }
      submitLabel="Guardar reglas"
    />
  );
}

export function QuizRulesBlock(props: {
  readonly training: InternalTrainingDetail;
  readonly editable: boolean;
}): JSX.Element {
  const { training, editable } = props;
  const { quiz } = training;
  const { max_attempts: attempts, time_limit_minutes: minutes } = quiz;
  return (
    <HrBlock
      id="reglas"
      title="Reglas del cuestionario"
      card
      action={editable ? <ChangeRules training={training} /> : null}
    >
      <FactList
        facts={[
          { label: 'Se aprueba con', value: `${String(quiz.pass_score)} %` },
          { label: 'Intentos', value: attempts === null ? 'Sin límite' : String(attempts) },
          { label: 'Tiempo', value: minutes === null ? 'Sin límite' : minutesText(minutes) },
          { label: 'Orden distinto para cada persona', value: quiz.shuffle ? 'Sí' : 'No' },
          { label: 'Muestra las correctas', value: quiz.show_answers ? 'Sí' : 'No' },
          { label: 'Meta de adherencia', value: `${String(quiz.adherence_goal)} %` },
        ]}
      />
    </HrBlock>
  );
}
