'use client';

import {
  breakFollowUpSchema,
  breakSummarySchema,
  type BreakFollowUp,
  type BreakSummary,
} from '@arza/contracts';
import { Badge, BarChart, FormField, ProgressStrips, StatCard } from '@arza/ui';
import { useState, type JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { monthLabel } from '../finance/ledger-ui';
import { HrBlock, HrNote, HrRows, type HrRow } from '../hr/hr-block';
import { ReportExport } from '../reports/report-export';
import { useSstQuery } from '../sst/sst-queries';
import { AttachEvidence } from './sst-breaks-evidence';
import { BreaksRecord } from './sst-breaks-record';

// Control de las pausas activas (B53): cifras del día y del mes, quién va, quién falta y el
// registro con el que se demuestra ante SST.

/** «85 %», o un guion si no había nada programado. */
export function percentText(percent: number | null): string {
  return percent === null ? '—' : `${String(percent)} %`;
}

function Figures({ summary }: { readonly summary: BreakSummary }): JSX.Element {
  const { day, month } = summary;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Cumplimiento del día"
        value={percentText(day.percent)}
        note={`${String(day.done)} de ${String(day.programmed)} pausas`}
      />
      <StatCard
        label="Participación del día"
        value={`${String(day.participants)} de ${String(day.people)}`}
        note="Personas con al menos una pausa"
      />
      <StatCard
        label={`Cumplimiento de ${monthLabel(day.date.slice(0, 7))}`}
        value={percentText(month.percent)}
        note={`${String(month.done)} de ${String(month.programmed)} pausas`}
      />
      <StatCard
        label={`Participación de ${monthLabel(day.date.slice(0, 7))}`}
        value={`${String(month.participants)} de ${String(month.people)}`}
        note="Personas con al menos una pausa"
      />
    </div>
  );
}

function ByDay({ days }: Pick<BreakSummary, 'days'>): JSX.Element {
  return (
    <HrBlock id="avance-por-dia" title="Avance por día">
      {days.length === 0 ? (
        <p className="text-muted-foreground">Este mes aún no tiene pausas programadas.</p>
      ) : (
        <BarChart
          title="Cumplimiento por día, en porcentaje"
          items={days.map((day) => ({
            label: formatDate(day.date).slice(0, 5),
            value: day.percent ?? 0,
          }))}
          format={percentText}
        />
      )}
    </HrBlock>
  );
}

type Person = BreakFollowUp['data'][number];

function PersonState({ person }: { readonly person: Person }): JSX.Element {
  const { absent, programmed, counted } = person;
  if (absent) return <Badge>Ausente</Badge>;
  if (programmed === 0) return <Badge>Sin pausas ese día</Badge>;
  if (counted >= programmed) return <Badge tone="success">Al día</Badge>;
  return counted === 0 ? (
    <Badge tone="warning">Falta</Badge>
  ) : (
    <Badge tone="info">Va en camino</Badge>
  );
}

function personRow(person: Person): HrRow {
  const { programmed, counted } = person;
  const progress = `${String(counted)} de ${String(programmed)}`;
  return {
    title: person.employee.name,
    detail:
      programmed === 0 ? undefined : (
        <span className="flex items-center gap-3">
          <span className="w-28">
            <ProgressStrips
              label={`${person.employee.name}: ${progress} pausas`}
              strips={Array.from({ length: programmed }, (_, i) =>
                i < counted ? 'done' : 'empty',
              )}
            />
          </span>
          {progress}
        </span>
      ),
    status: <PersonState person={person} />,
  };
}

function FollowUp({ date }: { readonly date: string }): JSX.Element {
  const query = useSstQuery(`/v1/sst/breaks/follow-up?date=${date}`, breakFollowUpSchema);
  return (
    <HrBlock id="quien-va" title="Quién va y quién falta">
      <QueryState query={query} loadingLabel="Cargando el avance de cada persona">
        {({ data }) => (
          <HrRows
            label="Avance por persona"
            items={data}
            empty="No hay colaboradores activos ese día."
            keyOf={(person) => person.employee.id}
            rowOf={personRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

export function BreaksControl(): JSX.Element {
  const [date, setDate] = useState(bogotaToday);
  const query = useSstQuery(`/v1/sst/breaks/summary?date=${date}`, breakSummarySchema);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <FormField
          id="fecha-pausas"
          label="Fecha"
          type="date"
          max={bogotaToday()}
          value={date}
          onChange={(event) => {
            if (event.target.value !== '') setDate(event.target.value);
          }}
        />
        <div className="flex flex-wrap items-start gap-2">
          <ReportExport report="active_breaks" start={{ period: date.slice(0, 7) }} />
          <AttachEvidence />
        </div>
      </div>
      <QueryState query={query} loadingLabel="Cargando las cifras">
        {(summary) => (
          <>
            {summary.program === null ? (
              <HrNote>
                No hay un programa vigente en esta fecha. Créelo en la pestaña «Programa» para que
                los colaboradores puedan registrar sus pausas.
              </HrNote>
            ) : null}
            <Figures summary={summary} />
            <ByDay days={summary.days} />
          </>
        )}
      </QueryState>
      <FollowUp date={date} />
      <BreaksRecord date={date} />
    </div>
  );
}
