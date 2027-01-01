'use client';

import {
  ANNOUNCEMENT_STATUSES,
  BOARD_POST_KINDS,
  managedBoardPostListResponseSchema,
  TRAINING_STATUS,
  type ManagedBoardPost,
} from '@arza/contracts';
import { Badge, FactList } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { NewRecord } from '../finance/ledger-ui';
import { TrainingActions } from '../hr/hr-admin-development';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { usePermissions } from '../session/permissions';
import { BoardPostForm, POSTS } from './admin-board-form';
import { hoursText, OutsideLink } from './wellbeing-parts';

// Cartelera para Talento Humano (B53): publicar, editar, poner de primera y terminar; la lista de
// quienes asisten es la misma de la formación.

const STATUS_TONE = {
  scheduled: 'info',
  active: 'success',
  expired: 'neutral',
  ended: 'neutral',
} as const;

type Activity = NonNullable<ManagedBoardPost['activity']>;

function Attendees({ activity }: { readonly activity: Activity }): JSX.Element | null {
  const names = activity.attendees
    .filter(({ attended }) => attended !== false)
    .map(({ employee }) => employee.name);
  if (activity.attendees.length === 0) return null;
  return (
    <p>
      <strong>{activity.status === 'held' ? 'Asistieron' : 'Van a asistir'}:</strong>{' '}
      {names.length === 0 ? 'nadie' : names.join(', ')}.
    </p>
  );
}

function ActivityBlock(props: {
  readonly post: ManagedBoardPost;
  readonly activity: Activity;
}): JSX.Element {
  const { post, activity } = props;
  const { can } = usePermissions();
  return (
    <>
      <FactList
        facts={[
          { label: 'Código', value: activity.code },
          { label: 'Fecha de la actividad', value: formatDate(activity.scheduled_on) },
          { label: 'Duración', value: hoursText(activity.hours) },
          { label: 'Lugar', value: activity.place },
          { label: 'Estado', value: TRAINING_STATUS[activity.status] },
          {
            label: 'Inscritos',
            value:
              activity.seats === null
                ? String(activity.taken_seats)
                : `${String(activity.taken_seats)} de ${String(activity.seats)}`,
          },
        ]}
      />
      <Attendees activity={activity} />
      {can('hr.training.manage') && activity.status === 'scheduled' ? (
        <RowActions>
          <TrainingActions training={{ ...activity, title: post.title }} noun="actividad" />
        </RowActions>
      ) : null}
    </>
  );
}

function EndPost({ post }: { readonly post: ManagedBoardPost }): JSX.Element {
  const api = useApiClient();
  return (
    <HrActionButton
      label="Terminar"
      pendingLabel="Terminando…"
      ariaLabel={`Terminar ${post.title}`}
      run={(csrfToken) =>
        api.post(`${POSTS}/${post.id}/actions/end`, { body: {}, csrfToken, version: post.version })
      }
      confirm={{
        title: `Terminar ${post.title}`,
        description:
          post.activity?.status === 'scheduled'
            ? 'Sale de la cartelera y ya no se puede editar. La actividad sigue en pie: si no se va a hacer, cancélela aparte.'
            : 'Sale de la cartelera y ya no se puede editar.',
        confirmLabel: 'Sí, terminar',
      }}
    />
  );
}

function PostActions({ post }: { readonly post: ManagedBoardPost }): JSX.Element | null {
  const api = useApiClient();
  if (post.status === 'ended') return null;
  const pin = post.pinned ? 'Quitar de primera' : 'Poner de primera';
  return (
    <>
      <NewRecord
        allowed
        variant="outline"
        label="Editar"
        ariaLabel={`Editar ${post.title}`}
        title={`Editar ${post.title}`}
        description="El cambio se ve de una vez si ya está publicada."
      >
        {(close) => <BoardPostForm post={post} onDone={close} />}
      </NewRecord>
      <HrActionButton
        key={pin}
        label={pin}
        pendingLabel="Guardando…"
        ariaLabel={`${pin}: ${post.title}`}
        run={(csrfToken) =>
          api.post(`${POSTS}/${post.id}/actions/pin`, {
            body: { pinned: !post.pinned },
            csrfToken,
            version: post.version,
          })
        }
      />
      <EndPost post={post} />
    </>
  );
}

function PostDetail({ post }: { readonly post: ManagedBoardPost }): JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-[90ch] whitespace-pre-line">{post.body}</p>
      {post.activity === null ? null : <ActivityBlock post={post} activity={post.activity} />}
      <RowActions>
        {post.image_file_id === null ? null : (
          <SupportButton
            path={`${POSTS}/${post.id}/image`}
            label="Abrir imagen"
            context={post.title}
          />
        )}
        {post.link_url === null ? null : (
          <OutsideLink href={post.link_url} label="Ver enlace" context={post.title} />
        )}
        <PostActions post={post} />
      </RowActions>
    </div>
  );
}

function postRow(post: ManagedBoardPost): HrRow {
  const dates = `Del ${formatDate(post.starts_on)} al ${formatDate(post.ends_on)}`;
  return {
    title: post.title,
    detail: `${BOARD_POST_KINDS[post.kind]} · ${dates}`,
    status: (
      <>
        {post.pinned ? <Badge>De primera</Badge> : null}
        <Badge tone={STATUS_TONE[post.status]}>{ANNOUNCEMENT_STATUSES[post.status]}</Badge>
      </>
    ),
    mark: String(post.version),
    content: <PostDetail post={post} />,
  };
}

export function AdminBoard(): JSX.Element {
  const query = useHrQuery(POSTS, managedBoardPostListResponseSchema);
  return (
    <HrBlock
      id="cartelera"
      title="Cartelera"
      action={
        <NewRecord
          allowed
          label="Publicar"
          title="Publicar en la cartelera"
          description="Sale y se retira sola en las fechas que escriba."
        >
          {(close) => <BoardPostForm onDone={close} />}
        </NewRecord>
      }
    >
      <HrNote>Es interna: solo la ven los colaboradores con su sesión.</HrNote>
      <QueryState query={query} loadingLabel="Cargando la cartelera">
        {({ data }) => (
          <HrRows
            label="Publicaciones"
            items={data}
            empty="Aún no hay publicaciones."
            keyOf={(post) => post.id}
            rowOf={postRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
