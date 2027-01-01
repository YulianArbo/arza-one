'use client';

import {
  recordBreakSchema,
  type BreakMaterial,
  type MyBreaks,
  type RecordBreak,
} from '@arza/contracts';
import { Button, ProgressStrips } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import type { AdminAction } from '../administration/admin-action';
import { FormError } from '../access/form-alert';
import { HrDialogForm } from '../hr/hr-dialog';
import { MY_BREAKS } from './break-queries';
import { formatSuggested, minutesText, nextMaterial } from './break-time';

// «Hoy» (B53): cuántas lleva, a qué hora va la siguiente y las dos formas de registrarla.

const OTHERS = [
  { value: 'own', label: 'Otra, por mi cuenta' },
  { value: 'group', label: 'Pausa dirigida en grupo' },
];

function recordBody({ activity = '', minutes = '' }: Record<string, string>): unknown {
  const fixed = activity === '' || OTHERS.some(({ value }) => value === activity);
  return {
    activity: fixed ? activity : 'material',
    material_id: fixed ? null : activity,
    minutes: Number(minutes),
  };
}

function AlreadyDone(props: {
  readonly materials: readonly BreakMaterial[];
  readonly minMinutes: number;
}): JSX.Element {
  const api = useApiClient();
  const { materials, minMinutes } = props;
  return (
    <HrDialogForm<RecordBreak>
      allowed
      variant="outline"
      label="Ya la hice"
      title="Ya hice mi pausa"
      description="Se registra con la fecha y la hora de ahora."
      fields={[
        {
          key: 'activity',
          label: 'Qué hizo',
          options: [...materials.map(({ id, title }) => ({ value: id, label: title })), ...OTHERS],
        },
        {
          key: 'minutes',
          label: 'Cuántos minutos duró',
          type: 'number',
          value: String(minMinutes),
          hint: `Si duró menos de ${minutesText(minMinutes)}, se guarda pero no suma a las de hoy.`,
        },
      ]}
      schema={recordBreakSchema}
      prepare={recordBody}
      run={(body, csrfToken, idempotencyKey) =>
        api.post(`${MY_BREAKS}/actions/record`, { body, csrfToken, idempotencyKey })
      }
      submitLabel="Registrar pausa"
    />
  );
}

const NOTHING_TODAY = {
  not_programmed: 'Hoy no hay pausas programadas. Si quiere, puede hacer una y queda registrada.',
  absent: 'Hoy tiene una ausencia aprobada: no tiene pausas programadas.',
} as const;

function titleOf({ programmed, counted, state }: MyBreaks): string {
  if (state !== 'programmed') return 'Hoy no tiene pausas programadas';
  if (counted >= programmed) return 'Listo por hoy';
  return counted === 0
    ? 'Hoy aún no ha hecho pausas'
    : `Lleva ${String(counted)} de ${String(programmed)} pausas`;
}

function noteOf(day: MyBreaks): string {
  if (day.state === 'absent' || day.state === 'not_programmed') return NOTHING_TODAY[day.state];
  if (day.next_time === null) return 'Si quiere, puede hacer otra. También queda registrada.';
  return `Hora sugerida para la siguiente: ${formatSuggested(day.next_time)} Es tiempo de trabajo y no se descuenta.`;
}

function Progress({ day }: { readonly day: MyBreaks }): JSX.Element {
  const { counted, programmed } = day;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-heading text-card-title font-semibold">{titleOf(day)}</h2>
      {programmed === 0 ? null : (
        <ProgressStrips
          label={`${String(Math.min(counted, programmed))} de ${String(programmed)} pausas hechas hoy`}
          strips={Array.from({ length: programmed }, (_, i) => (i < counted ? 'done' : 'empty'))}
        />
      )}
      <p className="text-muted-foreground">{noteOf(day)}</p>
    </div>
  );
}

function NoProgram(): JSX.Element {
  return (
    <section className="arza-highlight flex flex-col gap-2 rounded-xl border bg-card p-6">
      <h2 className="font-heading text-card-title font-semibold">
        SST está preparando el programa
      </h2>
      <p className="text-muted-foreground">
        Cuando empiece, aquí verá cuántas pausas le tocan y podrá registrarlas.
      </p>
    </section>
  );
}

function SafetyNote(): JSX.Element {
  return (
    <p className="text-sm">
      Si siente dolor o mareo, deténgase y avise en{' '}
      <Link href="/app/mi-espacio/reportar" className="text-primary underline underline-offset-4">
        Reportar a SST
      </Link>
      .
    </p>
  );
}

function StartNow(props: {
  readonly next: BreakMaterial;
  readonly start: AdminAction<string, unknown>;
}): JSX.Element {
  const { next, start } = props;
  return (
    <Button
      type="button"
      pending={start.pending}
      disabled={start.pending}
      onClick={() => {
        start.execute(next.id);
      }}
    >
      Hacer la pausa ahora
    </Button>
  );
}

export function TodayPanel(props: {
  readonly day: MyBreaks;
  readonly materials: readonly BreakMaterial[];
  readonly start: AdminAction<string, unknown>;
}): JSX.Element {
  const { day, materials, start } = props;
  if (day.program === null) return <NoProgram />;
  const next = nextMaterial(day.routine, materials, day.counted);
  return (
    <section
      aria-label="Hoy"
      className="arza-highlight grid items-center gap-6 rounded-xl border bg-card p-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
    >
      <Progress day={day} />
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {next === undefined ? null : <StartNow next={next} start={start} />}
          <AlreadyDone materials={materials} minMinutes={day.program.min_minutes} />
        </div>
        {next === undefined ? <p>SST aún no ha publicado rutinas para seguir aquí.</p> : null}
        {start.error === null ? null : <FormError error={start.error} />}
        <SafetyNote />
      </div>
      {start.dialog}
    </section>
  );
}
