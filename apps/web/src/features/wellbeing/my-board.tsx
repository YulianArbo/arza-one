'use client';

import {
  BOARD_POST_KINDS,
  boardPostListResponseSchema,
  type BoardPost,
  type OwnActivity,
} from '@arza/contracts';
import { Badge, Card, FactList, SelectField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock } from '../hr/hr-block';
import { HrActionButton, optionsOf } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import {
  hoursText,
  KindStrip,
  MY_WELLBEING,
  OutsideLink,
  PostImage,
  seatsText,
} from './wellbeing-parts';

// Cartelera de bienestar (B53): lo vigente hoy, con «Asistiré» en las actividades.

/** «Asistiré» o «Cancelar asistencia», mientras la actividad no haya pasado. */
export function AttendButton({ activity }: { readonly activity: OwnActivity }): JSX.Element | null {
  const api = useApiClient();
  const go = (action: 'join' | 'leave') => (csrfToken: string) =>
    api.post(`${MY_WELLBEING}/activities/${activity.id}/actions/${action}`, {
      body: {},
      csrfToken,
    });
  if (!activity.can_change) return null;
  if (activity.joined) {
    return (
      <HrActionButton
        key="leave"
        label="Cancelar asistencia"
        pendingLabel="Cancelando…"
        ariaLabel={`Cancelar asistencia a ${activity.title}`}
        run={go('leave')}
      />
    );
  }
  if (activity.seats_left === 0) return null;
  return (
    <HrActionButton
      key="join"
      label="Asistiré"
      pendingLabel="Inscribiendo…"
      ariaLabel={`Asistiré a ${activity.title}`}
      run={go('join')}
    />
  );
}

/** Si va, si asistió o qué pasó con la actividad. */
export function ActivityState({
  activity,
}: {
  readonly activity: OwnActivity;
}): JSX.Element | null {
  if (activity.status === 'cancelled') return <Badge tone="destructive">Se canceló</Badge>;
  if (activity.attended === true) return <Badge tone="success">Asistió</Badge>;
  if (activity.attended === false) return <Badge>No asistió</Badge>;
  if (activity.joined) return <Badge tone="success">Va a asistir</Badge>;
  return activity.seats_left === 0 ? <Badge tone="warning">Sin cupos</Badge> : null;
}

export function ActivityFacts({ activity }: { readonly activity: OwnActivity }): JSX.Element {
  return (
    <FactList
      facts={[
        { label: 'Fecha', value: formatDate(activity.scheduled_on) },
        { label: 'Duración', value: hoursText(activity.hours) },
        { label: 'Lugar', value: activity.place },
        { label: 'Cupos', value: seatsText(activity.seats_left, activity.seats) },
      ]}
    />
  );
}

function Post({ post }: { readonly post: BoardPost }): JSX.Element {
  const { activity } = post;
  return (
    <Card className="flex h-full flex-col overflow-hidden" aria-labelledby={`post-${post.id}`}>
      <KindStrip kind={post.kind} />
      {post.has_image ? <PostImage path={`${MY_WELLBEING}/board/${post.id}/image`} /> : null}
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 id={`post-${post.id}`} className="font-heading text-card-title font-semibold">
            {post.title}
          </h3>
          {activity === null ? null : <ActivityState activity={activity} />}
        </div>
        <p className="wrap-anywhere whitespace-pre-line">{post.body}</p>
        {activity === null ? null : <ActivityFacts activity={activity} />}
        <div className="mt-auto flex flex-wrap items-start gap-2 empty:hidden">
          {activity === null ? null : <AttendButton activity={activity} />}
          {post.link_url === null ? null : (
            <OutsideLink href={post.link_url} label="Ver más" context={post.title} />
          )}
        </div>
        <p className="text-[0.8125rem] text-muted-foreground">
          Publicado hasta el {formatDate(post.ends_on)}
        </p>
      </div>
    </Card>
  );
}

function Posts({ posts }: { readonly posts: readonly BoardPost[] }): JSX.Element {
  const [kind, setKind] = useState('');
  const shown = posts.filter((post) => kind === '' || post.kind === kind);
  if (posts.length === 0) {
    return <p className="text-muted-foreground">Hoy no hay publicaciones en la cartelera.</p>;
  }
  return (
    <>
      <SelectField
        id="clase-publicacion"
        label="Qué quiere ver"
        required={false}
        value={kind}
        onChange={(event) => {
          setKind(event.target.value);
        }}
        options={[{ value: '', label: 'Todo' }, ...optionsOf(BOARD_POST_KINDS)]}
      />
      {shown.length === 0 ? (
        <p role="status" className="text-muted-foreground">
          Hoy no hay publicaciones de esa clase.
        </p>
      ) : (
        <ul aria-label="Publicaciones" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((post) => (
            <li key={post.id}>
              <Post post={post} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function MyBoard(): JSX.Element {
  const query = useHrQuery(`${MY_WELLBEING}/board`, boardPostListResponseSchema);
  return (
    <HrBlock id="cartelera" title="Cartelera">
      <QueryState query={query} loadingLabel="Cargando la cartelera">
        {({ data }) => <Posts posts={data} />}
      </QueryState>
    </HrBlock>
  );
}
