'use client';

import {
  ownInternalTrainingListResponseSchema,
  TRAINING_KINDS,
  TRAINING_SOURCES,
  TRAINING_STATUS,
  trainingListResponseSchema,
  type OwnInternalTraining,
  type Training,
} from '@arza/contracts';
import { Badge, Button, Card, PageHeader, SectionTabs, SelectField } from '@arza/ui';
import Link from 'next/link';
import { useState, type JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { optionsOf } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { hoursText } from '../wellbeing/wellbeing-parts';
import { MY_TRAININGS, OWN_PATH } from './training-access';
import {
  ownerText,
  ProgressBadge,
  scoreText,
  SourceStrip,
  StageBadge,
  whenText,
} from './training-parts';

// Mi perfil › Mis capacitaciones (B53): lo que la persona tiene por hacer y todo lo que ya pasó,
// también la formación que convoca Talento Humano.

/** Sigue abierta y la persona no ha aprobado. */
export function isToDo({ stage, status }: OwnInternalTraining): boolean {
  return stage === 'published' && status !== 'approved';
}

function OpenOwn(props: {
  readonly training: OwnInternalTraining;
  readonly variant?: 'outline';
}): JSX.Element {
  const { training, variant } = props;
  const label = 'Abrir capacitación';
  return (
    <Button asChild {...(variant === undefined ? {} : { variant, size: 'sm' as const })}>
      <Link href={`${OWN_PATH}/${training.id}`} aria-label={`${label}: ${training.title}`}>
        <ActionIcon label={label} />
        {label}
      </Link>
    </Button>
  );
}

function ToDoCard({ training }: { readonly training: OwnInternalTraining }): JSX.Element {
  const titleId = `capacitacion-${training.id}`;
  return (
    <Card className="flex h-full flex-col overflow-hidden" aria-labelledby={titleId}>
      <SourceStrip source={training.source} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 id={titleId} className="font-heading text-card-title font-semibold wrap-anywhere">
          {training.title}
        </h3>
        <div className="flex flex-wrap gap-2">
          <ProgressBadge status={training.status} />
          {training.overdue ? <Badge tone="destructive">Vencida</Badge> : null}
          {training.mandatory ? <Badge>Obligatoria</Badge> : null}
        </div>
        <p className="font-medium">{whenText(training)}</p>
        <p className="text-[0.8125rem] text-muted-foreground">
          {hoursText(training.hours)} · La cargó {ownerText(training)}
        </p>
        <div className="mt-auto pt-1">
          <OpenOwn training={training} />
        </div>
      </div>
    </Card>
  );
}

function ToDo({ trainings }: { readonly trainings: readonly OwnInternalTraining[] }): JSX.Element {
  const [source, setSource] = useState('');
  const shown = trainings.filter((training) => source === '' || training.source === source);
  if (trainings.length === 0) {
    return <p className="text-muted-foreground">No tiene capacitaciones por hacer.</p>;
  }
  return (
    <>
      <SelectField
        id="origen-capacitacion"
        label="De quién viene"
        required={false}
        value={source}
        onChange={(event) => {
          setSource(event.target.value);
        }}
        options={[{ value: '', label: 'Todas' }, ...optionsOf(TRAINING_SOURCES)]}
      />
      {shown.length === 0 ? (
        <p role="status" className="text-muted-foreground">
          No tiene capacitaciones por hacer de ese origen.
        </p>
      ) : (
        <ul aria-label="Por hacer" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((training) => (
            <li key={training.id}>
              <ToDoCard training={training} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

interface Past {
  readonly id: string;
  /** Fecha por la que se ordena. */
  readonly date: string;
  readonly row: HrRow;
}

function internalPast(training: OwnInternalTraining): Past {
  const score = scoreText(training);
  const cancelled = training.stage === 'cancelled';
  return {
    id: training.id,
    date: training.approved_at ?? training.due_on ?? training.scheduled_on ?? '',
    row: {
      title: training.title,
      detail: [`La cargó ${ownerText(training)}`, hoursText(training.hours), score ?? '']
        .filter((text) => text !== '')
        .join(' · '),
      status: cancelled ? (
        <StageBadge stage="cancelled" />
      ) : (
        <ProgressBadge status={training.status} />
      ),
      content: (
        <RowActions>
          <OpenOwn training={training} variant="outline" />
        </RowActions>
      ),
    },
  };
}

function AttendedBadge({ training }: { readonly training: Training }): JSX.Element {
  const attended = training.attendees[0]?.attended;
  if (attended === true) return <Badge tone="success">Asistió</Badge>;
  if (attended === false) return <Badge>No asistió</Badge>;
  return <Badge tone="info">{TRAINING_STATUS[training.status]}</Badge>;
}

function hrPast(training: Training): Past {
  const { kind, scheduled_on: day, hours } = training;
  return {
    id: training.id,
    date: day,
    row: {
      title: training.title,
      detail: `${TRAINING_KINDS[kind]} de Talento Humano · ${formatDate(day)} · ${hoursText(hours)}`,
      status: <AttendedBadge training={training} />,
    },
  };
}

function History({
  trainings,
}: {
  readonly trainings: readonly OwnInternalTraining[];
}): JSX.Element {
  const query = useHrQuery('/v1/hr/me/trainings', trainingListResponseSchema);
  return (
    <HrBlock id="historial" title="Mi historial">
      <HrNote>Incluye la formación y las actividades a las que lo convocó Talento Humano.</HrNote>
      <QueryState query={query} loadingLabel="Cargando su historial">
        {({ data }) => (
          <HrRows
            label="Mi historial"
            items={[...trainings.map(internalPast), ...data.map(hrPast)].sort((a, b) =>
              b.date.localeCompare(a.date),
            )}
            empty="Aún no tiene formaciones."
            keyOf={({ id }) => id}
            rowOf={({ row }) => row}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function OwnTabs({ data }: { readonly data: readonly OwnInternalTraining[] }): JSX.Element {
  const toDo = data.filter(isToDo);
  return (
    <SectionTabs
      label="Mis capacitaciones"
      tabs={[
        {
          id: 'por-hacer',
          label: 'Por hacer',
          pending: toDo.length,
          content: () => (
            <HrBlock id="por-hacer" title="Por hacer">
              <ToDo trainings={toDo} />
            </HrBlock>
          ),
        },
        {
          id: 'historial',
          label: 'Mi historial',
          content: () => <History trainings={data.filter((training) => !isToDo(training))} />,
        },
      ]}
    />
  );
}

export function MyTrainings(): JSX.Element {
  const query = useHrQuery(MY_TRAININGS, ownInternalTrainingListResponseSchema);
  return (
    <div className="arza-touch flex flex-col gap-8">
      <PageHeader
        title="Mis capacitaciones"
        description="Lo que le falta por hacer y lo que ya terminó."
      />
      <QueryState query={query} loadingLabel="Cargando sus capacitaciones">
        {({ data }) => <OwnTabs data={data} />}
      </QueryState>
    </div>
  );
}
