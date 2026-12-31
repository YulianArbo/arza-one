'use client';

import type { BreakMaterial, MyBreaks, OwnBreak } from '@arza/contracts';
import { Button, ProgressStrips } from '@arza/ui';
import { useEffect, useRef, useState, type JSX } from 'react';

import { FormError } from '../access/form-alert';
import { BreakFigure } from './break-figure';
import { useRunStep, type RunStep } from './break-queries';
import { clockText, elapsedSeconds, stepAt } from './break-time';
import { MaterialLinks } from './material-links';

// La pausa guiada (B53): pasos, figura y reloj en una sola pantalla. El reloj cuenta desde la hora
// de inicio que guardó el servidor, así que recargar la página no lo reinicia. Al llegar a cero la
// pausa se termina sola.

const TICK_MS = 250;

/** La hora del servidor, que avanza con el reloj del equipo. */
function useServerNow(offset: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now + offset;
}

function RunButtons(props: {
  readonly paused: boolean;
  readonly pending: boolean;
  readonly canSkip: boolean;
  readonly onStep: (step: RunStep) => void;
  readonly onNext: () => void;
}): JSX.Element {
  const { paused, pending, onStep } = props;
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => {
          onStep(paused ? 'resume' : 'pause');
        }}
      >
        {paused ? 'Reanudar' : 'Pausar'}
      </Button>
      {props.canSkip ? (
        <Button type="button" variant="outline" disabled={pending} onClick={props.onNext}>
          Siguiente
        </Button>
      ) : null}
      <Button
        type="button"
        disabled={pending}
        onClick={() => {
          onStep('finish');
        }}
      >
        Terminar pausa
      </Button>
    </div>
  );
}

function StepText(props: {
  readonly title: string;
  readonly material: BreakMaterial | undefined;
  readonly index: number;
}): JSX.Element {
  const steps = props.material?.steps ?? [];
  const step = steps[props.index];
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm text-muted-foreground">
        {step === undefined
          ? 'Siga el material a su ritmo'
          : `${props.title}, paso ${String(props.index + 1)} de ${String(steps.length)}`}
      </p>
      <h2 aria-live="polite" className="font-heading text-card-title font-semibold">
        {step?.title ?? props.title}
      </h2>
      {step?.detail ? <p>{step.detail}</p> : null}
    </div>
  );
}

/** Una franja por paso: hechos, el actual y los que faltan. */
function StepStrips({ index, steps }: { readonly index: number; readonly steps: number }) {
  if (steps < 2) return null;
  return (
    <ProgressStrips
      label={`Paso ${String(index + 1)} de ${String(steps)}`}
      strips={Array.from({ length: steps }, (_, at) => {
        if (at === index) return 'review';
        return at < index ? 'done' : 'empty';
      })}
    />
  );
}

interface RunnerProps {
  readonly open: OwnBreak;
  readonly material: BreakMaterial | undefined;
  readonly program: MyBreaks['program'];
  /** Diferencia entre la hora del servidor y la del equipo, en milisegundos. */
  readonly offset: number;
  readonly onFinished: (result: OwnBreak) => void;
}

/** Reloj, paso y acciones de la pausa en curso. */
function useRun({ open, material, program, offset, onFinished }: RunnerProps) {
  const [skipped, setSkipped] = useState(0);
  const action = useRunStep(open, (result) => {
    if (result.status === 'done') onFinished(result);
  });
  const total = (material?.minutes ?? program?.min_minutes ?? 5) * 60;
  const elapsed = elapsedSeconds(open, useServerNow(offset));
  const steps = material?.steps.length ?? 0;
  const over = elapsed >= total;
  const finished = useRef(false);
  const { execute } = action;
  useEffect(() => {
    if (!over || finished.current) return;
    finished.current = true;
    execute('finish');
  }, [over, execute]);
  const index = Math.max(skipped, stepAt(elapsed, total, steps));
  const next = () => {
    setSkipped(index + 1);
  };
  return { action, index, next, canSkip: index < steps - 1, left: Math.max(0, total - elapsed) };
}

export function BreakRunner(props: RunnerProps): JSX.Element {
  const { open, material } = props;
  const { action, index, next, canSkip, left } = useRun(props);
  const paused = open.paused_at !== null;
  return (
    <section
      aria-label="Pausa en curso"
      className="grid overflow-hidden rounded-xl border bg-card md:grid-cols-2"
    >
      <div className="arza-stage pt-4">
        <BreakFigure
          movement={material?.steps[index]?.movement ?? 'calm'}
          posture={material?.posture ?? 'sitting'}
          moving={!paused}
          className="h-52 w-auto md:h-96"
        />
      </div>
      <div className="flex flex-col justify-center gap-4 p-4 md:p-8">
        <StepText title={open.activity} material={material} index={index} />
        <p role="timer" className="text-7xl font-semibold tracking-tight tabular-nums">
          {clockText(left)}
        </p>
        <StepStrips index={index} steps={material?.steps.length ?? 0} />
        {paused ? <p>En pausa: el tiempo detenido no se cuenta.</p> : null}
        <RunButtons
          paused={paused}
          pending={action.pending}
          canSkip={canSkip}
          onStep={action.execute}
          onNext={next}
        />
        {action.error === null ? null : <FormError error={action.error} />}
        {material === undefined ? null : <MaterialLinks material={material} />}
        <p className="text-sm">Si siente dolor o mareo, deténgase y avise.</p>
      </div>
      {action.dialog}
    </section>
  );
}
