'use client';

import { BREAK_FORMS, type MyBreaks, type OwnBreak } from '@arza/contracts';
import { Alert, AlertDescription, AlertTitle, Button, FactList } from '@arza/ui';
import { useEffect, useRef, type JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { formatTime, minutesText } from './break-time';

function SavedFacts({ result }: { readonly result: OwnBreak }): JSX.Element {
  return (
    <FactList
      facts={[
        { label: 'Actividad', value: result.activity },
        { label: 'Fecha', value: formatDate(result.date) },
        { label: 'Hora de inicio', value: formatTime(result.started_at) },
        { label: 'Duración', value: minutesText(result.minutes ?? 0) },
        { label: 'Cómo se registró', value: BREAK_FORMS[result.form] },
      ]}
    />
  );
}

/** Lo que quedó guardado al terminar una pausa guiada. */
export function BreakResult(props: {
  readonly result: OwnBreak;
  readonly program: MyBreaks['program'];
  readonly onClose: () => void;
}): JSX.Element {
  const { result, program } = props;
  const minutes = result.minutes ?? 0;
  const short = program !== null && !result.counts;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
  }, []);
  return (
    <div ref={box} tabIndex={-1} className="flex flex-col gap-5 outline-none">
      <Alert tone={short ? 'warning' : 'success'}>
        <AlertTitle>Su pausa quedó registrada</AlertTitle>
        <AlertDescription>
          {short
            ? `Duró menos de ${minutesText(program.min_minutes)}: se guarda, pero no suma a las de hoy.`
            : `${result.activity}, ${minutesText(minutes)}.`}
        </AlertDescription>
      </Alert>
      <section
        aria-label="Esto es lo que se guarda"
        className="arza-highlight flex flex-col gap-4 rounded-xl border bg-card p-6"
      >
        <h2 className="font-heading text-card-title font-semibold">Esto es lo que se guarda</h2>
        <SavedFacts result={result} />
        <p className="text-sm text-muted-foreground">
          Además, su nombre, documento, cargo, área y sede salen de su cuenta. La hora la pone el
          servidor.
        </p>
        <Button type="button" className="self-start" onClick={props.onClose}>
          Volver a mis pausas
        </Button>
      </section>
    </div>
  );
}
