'use client';

import {
  INTERNAL_TRAINING_STAGES,
  TRAINING_MODALITIES,
  TRAINING_PROGRESS,
  TRAINING_SOURCES,
  type InternalTraining,
  type OwnInternalTraining,
  type TrainingAudience,
  type TrainingProgress,
  type TrainingSource,
} from '@arza/contracts';
import { Badge, FactList, type Fact } from '@arza/ui';
import { Building2, Network, UserRound, type LucideIcon } from 'lucide-react';
import { createElement, type JSX } from 'react';

import { formatDate, formatDayOf } from '../../lib/format/date-time';
import { hoursText, OutsideLink } from '../wellbeing/wellbeing-parts';

// Piezas de las capacitaciones internas (B53) que usan quien la carga, quien la recibe y Talento
// Humano.

const STAGE_TONE = {
  draft: 'warning',
  published: 'info',
  closed: 'neutral',
  cancelled: 'destructive',
} as const;

const PROGRESS_TONE = {
  pending: 'warning',
  in_progress: 'info',
  approved: 'success',
  not_completed: 'neutral',
} as const;

export function StageBadge({ stage }: Pick<InternalTraining, 'stage'>): JSX.Element {
  return <Badge tone={STAGE_TONE[stage]}>{INTERNAL_TRAINING_STAGES[stage]}</Badge>;
}

export function ProgressBadge({ status }: { readonly status: TrainingProgress }): JSX.Element {
  return <Badge tone={PROGRESS_TONE[status]}>{TRAINING_PROGRESS[status]}</Badge>;
}

/** «Aprobada con 90 %, el 05/01/2027»; sin nota, nada. */
export function scoreText(one: Pick<OwnInternalTraining, 'score' | 'approved_at'>): string | null {
  if (one.score === null) return null;
  const score = `Nota: ${String(one.score)} %`;
  return one.approved_at === null ? score : `${score} · ${formatDayOf(one.approved_at)}`;
}

const AUDIENCE_TEXT: Readonly<Record<TrainingAudience, string>> = {
  direct: 'Equipo directo',
  team: 'Todo el equipo',
  area: 'Un área del equipo',
  people: 'Personas escogidas',
  company: 'Toda la compañía',
};

/** A quién va, dicho igual para quien la cargó y para Talento Humano. */
export function audienceText({ audience, area }: InternalTraining): string {
  return area?.name ?? AUDIENCE_TEXT[audience];
}

type When = Pick<
  InternalTraining,
  'modality' | 'due_on' | 'scheduled_on' | 'start_time' | 'place' | 'meeting_url'
>;

/** «Plazo: 20/01/2027» o «Sesión: 15/01/2027, 14:30». */
export function whenText({ modality, due_on, scheduled_on, start_time }: When): string {
  if (modality === 'self_paced') return `Plazo: ${formatDate(due_on)}`;
  return `Sesión: ${formatDate(scheduled_on)}, ${start_time ?? ''}`;
}

/** «La cargó Ana Prueba, Gerente». */
export function ownerText(training: Pick<InternalTraining, 'owner' | 'owner_position'>): string {
  const { owner, owner_position: position } = training;
  return position === null ? owner.name : `${owner.name}, ${position}`;
}

export function peopleText(total: number): string {
  return total === 1 ? '1 persona' : `${String(total)} personas`;
}

/** «2 puntos». */
export function pointsText(points: number): string {
  return points === 1 ? '1 punto' : `${String(points)} puntos`;
}

/** Datos que ven todos, con el enlace de la reunión si lo tiene. */
export function TrainingFacts(props: {
  readonly training: InternalTraining | OwnInternalTraining;
  readonly extra?: readonly Fact[];
}): JSX.Element {
  const { training, extra = [] } = props;
  const session: Fact[] =
    training.modality === 'self_paced'
      ? [{ label: 'Plazo', value: formatDate(training.due_on) }]
      : [
          { label: 'Fecha', value: formatDate(training.scheduled_on) },
          { label: 'Hora', value: training.start_time ?? 'Por definir' },
          { label: 'Lugar', value: training.place ?? 'Reunión en línea' },
        ];
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-[90ch] wrap-anywhere whitespace-pre-line">{training.objective}</p>
      <FactList
        facts={[
          { label: 'Código', value: training.code },
          { label: 'Cómo se hace', value: TRAINING_MODALITIES[training.modality] },
          ...session,
          { label: 'Duración', value: hoursText(training.hours) },
          { label: 'Obligatoria', value: training.mandatory ? 'Sí' : 'No' },
          { label: 'La cargó', value: ownerText(training) },
          ...extra,
        ]}
      />
      {training.meeting_url === null ? null : (
        <div>
          <OutsideLink
            href={training.meeting_url}
            label="Ir a la reunión"
            context={training.title}
          />
        </div>
      )}
    </div>
  );
}

const SOURCE_LOOK: Readonly<Record<TrainingSource, { icon: LucideIcon; module: string }>> = {
  company: { icon: Building2, module: 'capacitacion-compania' },
  line: { icon: Network, module: 'capacitacion-jefe' },
  manager: { icon: UserRound, module: 'capacitacion-jefe' },
};

/** Franja de una tarjeta: de dónde le llega, siempre con ícono y texto. */
export function SourceStrip({ source }: { readonly source: TrainingSource }): JSX.Element {
  const { icon, module } = SOURCE_LOOK[source];
  return (
    <div data-module={module}>
      <p className="arza-stage grid-flow-col justify-start gap-2 px-4 py-3 text-sm font-semibold">
        {createElement(icon, { 'aria-hidden': true, className: 'size-5' })}
        {TRAINING_SOURCES[source]}
      </p>
    </div>
  );
}
