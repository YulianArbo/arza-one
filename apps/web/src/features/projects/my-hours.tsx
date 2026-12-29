'use client';

import type { TimeEntry, TimeOptions } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { Timer } from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { OpenRecord } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrNote, RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { itemLabel, PROJECT_PATHS, TIME_ENTRY_STATUSES, TIME_TONES } from './labels';
import { useMyTime, useTimeOptions } from './queries';
import { TimeForm } from './time-form';
import { hoursText } from './time-panel';

// «Mis horas» (B27, ficha 17.8): las horas de la persona en todos sus proyectos de las últimas
// semanas, con su estado, y el registro en cualquiera de los proyectos donde es del equipo.

function LogTime({ options }: { readonly options: TimeOptions }): JSX.Element {
  if (options.projects.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Usted aún no está en el equipo de un proyecto abierto.
      </p>
    );
  }
  return (
    <RecordDialog
      triggerLabel="Registrar horas"
      title="Registrar horas"
      description="Máximo siete días de atraso, en cuartos de hora."
    >
      {(close) => (
        <TimeForm
          projects={options.projects.map((project) => ({
            id: project.id,
            label: `${project.code} · ${project.name}`,
            items: project.items,
          }))}
          earliest={options.earliest_date}
          today={options.today}
          onDone={close}
        />
      )}
    </RecordDialog>
  );
}

function EntryStatus({ entry }: { readonly entry: TimeEntry }): JSX.Element {
  return <Badge tone={TIME_TONES[entry.status]}>{TIME_ENTRY_STATUSES[entry.status]}</Badge>;
}

function entryCells(entry: TimeEntry): readonly ReactNode[] {
  return [
    formatDate(entry.work_date),
    <Link
      key="proyecto"
      className="text-primary underline"
      href={PROJECT_PATHS.project(entry.project.id)}
    >
      {entry.project.code}
    </Link>,
    entry.item === null ? 'General' : itemLabel(entry.item),
    <span key="horas" className="tabular-nums">
      {hoursText(entry.hours)}
    </span>,
    entry.billable ? 'Sí' : 'No',
    <div key="estado">
      <EntryStatus entry={entry} />
      {entry.decision_note === null ? null : (
        <p className="text-xs text-muted-foreground">{entry.decision_note}</p>
      )}
    </div>,
  ];
}

/** Las mismas horas en el celular. */
function entryRow(entry: TimeEntry): HrRow {
  return {
    title: `${formatDate(entry.work_date)} · ${hoursText(entry.hours)}`,
    detail: entry.project.code,
    status: <EntryStatus entry={entry} />,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Ítem', value: entry.item === null ? 'General' : itemLabel(entry.item) },
            { label: 'Se cobra', value: entry.billable ? 'Sí' : 'No' },
            ...(entry.decision_note === null
              ? []
              : [{ label: 'Nota', value: entry.decision_note }]),
          ]}
        />
        <RowActions>
          <OpenRecord href={PROJECT_PATHS.project(entry.project.id)} label="Abrir el proyecto" />
        </RowActions>
      </>
    ),
  };
}

function Entries(props: { readonly entries: readonly TimeEntry[]; readonly total: number }) {
  if (props.entries.length === 0) {
    return (
      <EmptyState
        icon={<Timer />}
        title="Sin horas registradas"
        description="Registre cada día lo que trabajó en sus proyectos."
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <HrNote>{`Sus horas: ${hoursText(props.total)}`}</HrNote>
      <RecordTable
        label="Sus horas"
        headers={['Día', 'Proyecto', 'Ítem', 'Horas', 'Se cobra', 'Estado']}
        items={props.entries}
        keyOf={(entry) => entry.id}
        cellsOf={entryCells}
        rowOf={entryRow}
      />
    </div>
  );
}

export function MyHours(): JSX.Element {
  const options = useTimeOptions();
  const entries = useMyTime({});
  return (
    <div className="flex flex-col gap-5">
      {/* «Volver a Proyectos» está en la barra superior (B22B). */}
      <PageHeader
        title="Mis horas"
        description="Sus horas en todos sus proyectos. Se registran máximo con siete días de atraso."
      />
      <QueryState query={options} loadingLabel="Cargando sus proyectos">
        {(data) => <LogTime options={data} />}
      </QueryState>
      <QueryState query={entries} loadingLabel="Cargando sus horas">
        {(data) => <Entries entries={data.data} total={data.total_hours} />}
      </QueryState>
    </div>
  );
}
