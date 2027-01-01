'use client';

import {
  BOARD_POST_KINDS,
  hrCreatedResponseSchema,
  saveBoardPostSchema,
  type ManagedBoardPost,
  type SaveBoardPost,
} from '@arza/contracts';
import { useState, type JSX } from 'react';
import { z } from 'zod';

import { useApiClient } from '../../lib/api/api-provider';
import { bogotaToday } from '../crm/labels';
import { optionsOf, orNull } from '../hr/hr-dialog';
import { HrForm, type HrField } from '../hr/hr-form';
import { CheckboxField } from '../organization/record-dialog';

// Crear o cambiar una publicación de la cartelera (B53). Con inscripción, la publicación crea su
// actividad; después ya no se le quita, porque puede haber gente apuntada.

export const POSTS = '/v1/hr/board-posts';

/** El mismo contrato, con cada problema en su campo aunque venga dentro de la actividad. */
const formSchema: z.ZodType<SaveBoardPost> = z.unknown().transform((value, context) => {
  const parsed = saveBoardPostSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  for (const { message, path } of parsed.error.issues) {
    context.addIssue({ code: 'custom', message, path: path.slice(-1) });
  }
  return z.NEVER;
});

const SIGNUP: HrField = {
  key: 'signup',
  label: '¿La gente se inscribe?',
  options: [
    { value: 'yes', label: 'Sí, con «Asistiré»' },
    { value: 'no', label: 'No, solo informa' },
  ],
  value: 'no',
  showWhen: { key: 'kind', value: 'activity' },
};

function detailFields(activity: ManagedBoardPost['activity']): HrField[] {
  return [
    {
      key: 'scheduled_on',
      label: 'Fecha de la actividad',
      type: 'date',
      value: activity?.scheduled_on ?? '',
    },
    {
      key: 'hours',
      label: 'Duración en horas',
      type: 'number',
      value: String(activity?.hours ?? 1),
    },
    { key: 'place', label: 'Lugar', value: activity?.place ?? '' },
    {
      key: 'seats',
      label: 'Cupos (opcional)',
      type: 'number',
      value: activity?.seats?.toString() ?? '',
      hint: 'Déjelo vacío si no hay límite.',
    },
  ];
}

/** Una actividad ya creada muestra siempre sus datos; en las demás, primero se pregunta. */
function activityFields(activity: ManagedBoardPost['activity']): HrField[] {
  const details = detailFields(activity);
  if (activity !== null) return details;
  const showWhen = { key: SIGNUP.key, value: 'yes' };
  return [SIGNUP, ...details.map((field) => ({ ...field, showWhen }))];
}

function postFields(post: ManagedBoardPost | undefined): HrField[] {
  // Con inscripción la clase no cambia: la actividad ya existe.
  const kinds = post?.activity ? { activity: BOARD_POST_KINDS.activity } : BOARD_POST_KINDS;
  return [
    { key: 'kind', label: 'Clase', options: optionsOf(kinds), value: post?.kind ?? '' },
    { key: 'title', label: 'Título', value: post?.title ?? '' },
    {
      key: 'body',
      label: 'Texto',
      type: 'textarea',
      value: post?.body ?? '',
      hint: 'La ve toda la compañía: no escriba cumpleaños, incapacidades ni otros datos de una persona. Si es una actividad, escriba aquí la hora.',
    },
    ...activityFields(post?.activity ?? null),
    {
      key: 'starts_on',
      label: 'Se publica desde',
      type: 'date',
      value: post?.starts_on ?? bogotaToday(),
    },
    { key: 'ends_on', label: 'Se retira después del', type: 'date', value: post?.ends_on ?? '' },
    {
      key: 'link_url',
      label: 'Enlace (opcional)',
      value: post?.link_url ?? '',
      hint: 'Completo, que empiece por https://',
    },
  ];
}

function postBody(values: Record<string, string>, hasActivity: boolean): unknown {
  const { signup, scheduled_on, hours, place, seats = '', link_url, ...rest } = values;
  const withActivity = hasActivity || (values['kind'] === 'activity' && signup === 'yes');
  return {
    ...rest,
    link_url: orNull(link_url),
    activity: withActivity
      ? { scheduled_on, hours: Number(hours), place, seats: seats === '' ? null : Number(seats) }
      : null,
  };
}

/** Sin imagen nueva se conserva la que ya tenía, salvo que se quite. */
function useSavePost(post: ManagedBoardPost | undefined, dropImage: boolean) {
  const api = useApiClient();
  const kept = dropImage ? null : (post?.image_file_id ?? null);
  return (input: SaveBoardPost, csrfToken: string, idempotencyKey: string) => {
    const body = { ...input, image_file_id: input.image_file_id ?? kept };
    return post === undefined
      ? api.post(POSTS, { body, csrfToken, idempotencyKey, schema: hrCreatedResponseSchema })
      : api.patch(`${POSTS}/${post.id}`, { body, csrfToken, version: post.version });
  };
}

export function BoardPostForm(props: {
  readonly post?: ManagedBoardPost;
  readonly onDone: () => void;
}): JSX.Element {
  const { post, onDone } = props;
  const [dropImage, setDropImage] = useState(false);
  const save = useSavePost(post, dropImage);
  const hasImage = post !== undefined && post.image_file_id !== null;
  return (
    <HrForm
      fields={postFields(post)}
      attachment={{
        key: 'image_file_id',
        label: hasImage ? 'Cambiar imagen (opcional)' : 'Imagen (opcional)',
        accept: 'image/jpeg,image/png',
      }}
      schema={formSchema}
      prepare={(values) => postBody(values, post !== undefined && post.activity !== null)}
      run={save}
      label={post === undefined ? 'Publicar' : 'Guardar'}
      onDone={onDone}
    >
      {hasImage ? (
        <CheckboxField
          id="quitar-imagen"
          label="Quitar la imagen actual"
          hint="Si adjunta otra, reemplaza a la actual."
          checked={dropImage}
          onChange={setDropImage}
        />
      ) : null}
    </HrForm>
  );
}
