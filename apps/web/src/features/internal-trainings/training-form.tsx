'use client';

import {
  hrCreatedResponseSchema,
  saveInternalTrainingSchema,
  TRAINING_AUDIENCES,
  TRAINING_MODALITIES,
  type InternalTrainingDetail,
  type SaveInternalTraining,
  type TrainingAudience,
  type TrainingAudienceOptions,
} from '@arza/contracts';
import { useRouter } from 'next/navigation';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { HrNote } from '../hr/hr-block';
import { optionsOf, orNull } from '../hr/hr-dialog';
import { HrForm, type HrField } from '../hr/hr-form';
import { LOAD_PATH, TRAININGS } from './training-access';
import { peopleText } from './training-parts';

// Datos de una capacitación interna (B53): de qué trata, para quién y cuándo. El material se agrega
// después, en su pantalla. Las opciones de «¿Para quién?» las da la API según el organigrama.

const YES_NO = { yes: 'Sí', no: 'No' };
const yesNo = (value: boolean | undefined, missing: string): string => {
  if (value === undefined) return missing;
  return value ? 'yes' : 'no';
};

/** Solo los alcances que la persona tiene, cada uno con cuánta gente cubre. */
function audienceOptions(options: TrainingAudienceOptions): { value: string; label: string }[] {
  const counted: [TrainingAudience, number | null][] = [
    ['direct', options.direct],
    ['team', options.team],
    ['company', options.company],
  ];
  const choices = counted.flatMap(([value, people]) =>
    people === null
      ? []
      : [{ value, label: `${TRAINING_AUDIENCES[value]} (${peopleText(people)})` }],
  );
  const plain = (value: TrainingAudience) => ({ value, label: TRAINING_AUDIENCES[value] });
  return [
    ...choices,
    ...(options.areas.length === 0 ? [] : [plain('area')]),
    ...(options.people.length === 0 ? [] : [plain('people')]),
  ];
}

function audienceFields(
  options: TrainingAudienceOptions,
  training: InternalTrainingDetail | undefined,
): HrField[] {
  return [
    {
      key: 'audience',
      label: '¿Para quién?',
      options: audienceOptions(options),
      value: training?.audience ?? '',
      hint: 'Le llega según el organigrama. Usted no se cuenta.',
    },
    {
      key: 'area_id',
      label: 'Área',
      options: options.areas.map(({ id, name, people }) => ({
        value: id,
        label: `${name} (${peopleText(people)})`,
      })),
      value: training?.area?.id ?? '',
      showWhen: { key: 'audience', value: 'area' },
    },
    {
      key: 'employee_ids',
      label: 'Personas',
      type: 'checkboxes',
      options: options.people.map(({ id, name, position }) => ({
        value: id,
        label: `${name} · ${position}`,
      })),
      value: training?.employee_ids.join('\n') ?? '',
      showWhen: { key: 'audience', value: 'people' },
    },
  ];
}

const SESSION_FIELDS = [
  { key: 'scheduled_on', label: 'Fecha de la sesión', type: 'date' },
  { key: 'start_time', label: 'Hora', type: 'time' },
  { key: 'place', label: 'Lugar (si es presencial)' },
  {
    key: 'meeting_url',
    label: 'Enlace de la reunión (si es en línea)',
    hint: 'Completo, que empiece por https://',
  },
] as const;

/** Lo que se pregunta solo si es con fecha y hora. */
function sessionFields(training: InternalTrainingDetail | undefined): HrField[] {
  const showWhen = { key: 'modality', value: 'scheduled' };
  return SESSION_FIELDS.map((field) => ({
    ...field,
    value: training?.[field.key] ?? '',
    showWhen,
  }));
}

function scheduleFields(training: InternalTrainingDetail | undefined): HrField[] {
  // Publicada, la forma de hacerla ya no cambia.
  const fixed = training !== undefined && training.stage !== 'draft';
  const modalities = optionsOf(TRAINING_MODALITIES).filter(
    ({ value }) => !fixed || value === training.modality,
  );
  return [
    {
      key: 'modality',
      label: '¿Cómo se hace?',
      options: modalities,
      value: training?.modality ?? '',
    },
    {
      key: 'due_on',
      label: 'Plazo para terminarla',
      type: 'date',
      value: training?.due_on ?? '',
      showWhen: { key: 'modality', value: 'self_paced' },
    },
    ...sessionFields(training),
  ];
}

function trainingFields(
  options: TrainingAudienceOptions,
  training: InternalTrainingDetail | undefined,
): HrField[] {
  return [
    { key: 'title', label: 'Título', value: training?.title ?? '' },
    {
      key: 'objective',
      label: '¿De qué trata?',
      type: 'textarea',
      value: training?.objective ?? '',
      hint: 'No escriba datos de clientes ni de otras áreas.',
    },
    ...audienceFields(options, training),
    {
      key: 'hours',
      label: 'Duración en horas',
      type: 'number',
      value: String(training?.hours ?? 1),
    },
    ...scheduleFields(training),
    {
      key: 'mandatory',
      label: '¿Es obligatoria?',
      options: optionsOf(YES_NO),
      value: yesNo(training?.mandatory, ''),
    },
    {
      key: 'counts_for_sst',
      label: '¿Cuenta como formación de seguridad y salud?',
      options: optionsOf(YES_NO),
      value: yesNo(training?.counts_for_sst, 'no'),
    },
  ];
}

function trainingBody(
  values: Record<string, string>,
  training: InternalTrainingDetail | undefined,
): unknown {
  const { area_id, employee_ids = '', hours, mandatory, counts_for_sst, ...rest } = values;
  return {
    ...rest,
    area_id: orNull(area_id),
    employee_ids: employee_ids.split('\n').filter((id) => id !== ''),
    hours: Number(hours),
    mandatory: mandatory === '' ? undefined : mandatory === 'yes',
    counts_for_sst: counts_for_sst === 'yes',
    due_on: orNull(values['due_on']),
    scheduled_on: orNull(values['scheduled_on']),
    start_time: orNull(values['start_time']),
    place: orNull(values['place']),
    meeting_url: orNull(values['meeting_url']),
    // Las reglas del cuestionario se conservan; se cambian con sus preguntas.
    ...(training === undefined ? {} : { quiz: training.quiz }),
  };
}

/** Crea el borrador y abre su pantalla, o guarda los cambios. */
function useSaveTraining(training: InternalTrainingDetail | undefined) {
  const api = useApiClient();
  const router = useRouter();
  return async (body: SaveInternalTraining, csrfToken: string, idempotencyKey: string) => {
    if (training !== undefined) {
      const { id, version } = training;
      await api.patch(`${TRAININGS}/${id}`, { body, csrfToken, version });
      return;
    }
    const schema = hrCreatedResponseSchema;
    const created = await api.post(TRAININGS, { body, csrfToken, idempotencyKey, schema });
    router.push(`${LOAD_PATH}/${created.id}`);
  };
}

export function TrainingForm(props: {
  readonly options: TrainingAudienceOptions;
  readonly training?: InternalTrainingDetail;
  readonly onDone: () => void;
}): JSX.Element {
  const { options, training, onDone } = props;
  const save = useSaveTraining(training);
  return (
    <HrForm
      fields={trainingFields(options, training)}
      schema={saveInternalTrainingSchema}
      prepare={(values) => trainingBody(values, training)}
      run={save}
      label={training === undefined ? 'Guardar borrador' : 'Guardar'}
      onDone={onDone}
    >
      {options.empty_areas.length === 0 ? null : (
        <HrNote>
          Áreas sin ningún cargo en el organigrama, a las que no le llega a nadie:{' '}
          {options.empty_areas.join(', ')}.
        </HrNote>
      )}
    </HrForm>
  );
}
