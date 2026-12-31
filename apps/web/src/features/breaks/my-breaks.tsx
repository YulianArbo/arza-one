'use client';

import { BREAK_FORMS, type BreakMaterial, type MyBreaks, type OwnBreak } from '@arza/contracts';
import { Alert, AlertDescription, Badge, FactList, PageHeader } from '@arza/ui';
import { useState, type JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, type HrRow } from '../hr/hr-block';
import { BreakResult } from './break-result';
import { BreakRunner } from './break-runner';
import { useBreakMaterials, useMyBreaks, useStartBreak } from './break-queries';
import { formatTime, minutesText } from './break-time';
import { MyAdjustment } from './my-breaks-adjustment';
import { ChooseBreak } from './my-breaks-choose';
import { TodayPanel } from './my-breaks-today';

// Mi perfil › Pausas activas (B53). Con una pausa en curso la pantalla muestra solo esa pausa.

function OwnState({ item }: { readonly item: OwnBreak }): JSX.Element {
  if (item.status === 'voided') return <Badge tone="destructive">Anulada</Badge>;
  return item.counts ? <Badge tone="success">Hecha</Badge> : <Badge>Corta: no cuenta</Badge>;
}

function ownRow(item: OwnBreak): HrRow {
  return {
    title: item.activity,
    detail: `${formatDate(item.date)}, ${formatTime(item.started_at)}`,
    status: <OwnState item={item} />,
    content: (
      <FactList
        facts={[
          { label: 'Duración', value: minutesText(item.minutes ?? 0) },
          { label: 'Cómo se registró', value: BREAK_FORMS[item.form] },
          ...(item.void_reason === null
            ? []
            : [{ label: 'Por qué se anuló', value: item.void_reason }]),
        ]}
      />
    ),
  };
}

function MyRecord({ history }: { readonly history: readonly OwnBreak[] }): JSX.Element {
  return (
    <HrBlock id="mi-registro" title="Mi registro">
      <HrNote>Solo usted y SST ven estos datos.</HrNote>
      <HrRows
        label="Mi registro de pausas"
        items={history}
        empty="Su primera pausa aparecerá aquí."
        keyOf={(item) => item.id}
        rowOf={ownRow}
      />
    </HrBlock>
  );
}

function Overview(props: {
  readonly day: MyBreaks;
  readonly materials: readonly BreakMaterial[];
}): JSX.Element {
  const { day, materials } = props;
  const start = useStartBreak();
  return (
    <>
      <TodayPanel day={day} materials={materials} start={start} />
      {day.routine === null ? null : (
        <Alert tone="info">
          <AlertDescription>
            SST preparó una rutina para usted: {day.routine.title}. Es la que se abre con «Hacer la
            pausa ahora».
          </AlertDescription>
        </Alert>
      )}
      <ChooseBreak materials={materials} start={day.program === null ? null : start} />
      <MyAdjustment />
      <MyRecord history={day.history} />
    </>
  );
}

/** El resumen del día o, si hay una pausa en curso, solo esa pausa. */
function DayView(props: {
  readonly day: MyBreaks;
  readonly offset: number;
  readonly onFinished: (result: OwnBreak) => void;
}): JSX.Element {
  const { day } = props;
  const { open, routine } = day;
  const materials = useBreakMaterials();
  return (
    <QueryState query={materials} loadingLabel="Cargando las rutinas">
      {({ data }) =>
        open === null ? (
          <Overview day={day} materials={data} />
        ) : (
          <BreakRunner
            key={open.id}
            open={open}
            material={[...data, ...(routine === null ? [] : [routine])].find(
              ({ id }) => id === open.material_id,
            )}
            program={day.program}
            offset={props.offset}
            onFinished={props.onFinished}
          />
        )
      }
    </QueryState>
  );
}

export function MyBreaksPanel(): JSX.Element {
  const query = useMyBreaks();
  const [finished, setFinished] = useState<OwnBreak | null>(null);
  const close = () => {
    setFinished(null);
  };
  return (
    <div className="arza-touch flex flex-col gap-8">
      <PageHeader
        title="Pausas activas"
        description="Haga su pausa y quede registrada con fecha y hora."
      />
      <QueryState query={query} loadingLabel="Cargando sus pausas">
        {(day) =>
          finished === null ? (
            <DayView
              day={day}
              offset={Date.parse(day.now) - query.dataUpdatedAt}
              onFinished={setFinished}
            />
          ) : (
            <BreakResult result={finished} program={day.program} onClose={close} />
          )
        }
      </QueryState>
    </div>
  );
}
