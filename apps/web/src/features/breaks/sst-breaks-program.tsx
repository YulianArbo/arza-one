'use client';

import {
  breakProgramListResponseSchema,
  createBreakProgramSchema,
  type BreakProgram,
} from '@arza/contracts';
import { Badge, FactList } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { HrBlock, HrNote, HrRows, type HrRow } from '../hr/hr-block';
import { HrDialogForm } from '../hr/hr-dialog';
import type { HrField } from '../hr/hr-form';
import { useSstQuery } from '../sst/sst-queries';
import { formatSuggested, minutesText } from './break-time';

// Programa de pausas (B53): cada cambio crea un programa nuevo; el anterior queda en el historial
// para que las cifras de sus días no cambien.

const PROGRAMS = '/v1/sst/breaks/programs';
const MAX_PAUSES = 6;
const WEEK = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

function count(from: number): number[] {
  return Array.from({ length: MAX_PAUSES - from + 1 }, (_, index) => from + index);
}

/** Una hora por pausa; solo se ven las que caben en las pausas escogidas. */
function timeField(number: number, current: BreakProgram | undefined): HrField {
  return {
    key: `time_${String(number)}`,
    label: `Hora sugerida de la pausa ${String(number)}`,
    type: 'time',
    value: current?.suggested_times[number - 1] ?? '',
    ...(number === 1
      ? {}
      : { showWhen: { key: 'pauses_per_day', value: count(number).map(String) } }),
  };
}

function programFields(current: BreakProgram | undefined): HrField[] {
  const pauses = current?.pauses_per_day ?? 2;
  return [
    {
      key: 'pauses_per_day',
      label: 'Pausas por día',
      value: String(pauses),
      options: count(1).map((value) => ({ value: String(value), label: String(value) })),
    },
    ...count(1).map((number) => timeField(number, current)),
    {
      key: 'min_minutes',
      label: 'Duración mínima en minutos',
      type: 'number',
      value: String(current?.min_minutes ?? 5),
      hint: 'Una pausa más corta se guarda, pero no cuenta.',
    },
    {
      key: 'days',
      label: 'Días',
      type: 'checkboxes',
      options: WEEK.map((label, index) => ({ value: String(index + 1), label })),
      value: (current?.days ?? [1, 2, 3, 4, 5]).join('\n'),
    },
    {
      key: 'reminder',
      label: 'Recordatorio',
      type: 'checkboxes',
      options: [{ value: 'yes', label: 'Avisar a la hora sugerida a quien le falte la pausa' }],
      value: (current?.reminder ?? true) ? 'yes' : '',
    },
    { key: 'valid_from', label: 'Rige desde', type: 'date', value: bogotaToday() },
  ];
}

function programBody(values: Record<string, string>): unknown {
  const pauses = Number(values['pauses_per_day']);
  return {
    pauses_per_day: pauses,
    min_minutes: Number(values['min_minutes']),
    suggested_times: count(1)
      .slice(0, pauses)
      .map((number) => values[`time_${String(number)}`] ?? ''),
    days: (values['days'] ?? '').split('\n').filter(Boolean).map(Number),
    reminder: values['reminder'] === 'yes',
    valid_from: values['valid_from'],
  };
}

function NewProgram({ current }: { readonly current: BreakProgram | undefined }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label={current === undefined ? 'Crear programa' : 'Cambiar programa'}
      title={current === undefined ? 'Crear el programa' : 'Cambiar el programa'}
      description="El programa anterior queda en el historial y sus cifras no cambian."
      fields={programFields(current)}
      schema={createBreakProgramSchema}
      prepare={programBody}
      run={(body, csrfToken) => api.post(PROGRAMS, { body, csrfToken })}
      submitLabel="Guardar programa"
    />
  );
}

function StateBadge({ program }: { readonly program: BreakProgram }): JSX.Element {
  const today = bogotaToday();
  if (program.valid_from > today) return <Badge tone="info">Empieza después</Badge>;
  if (program.valid_to !== null && program.valid_to < today) return <Badge>Terminado</Badge>;
  return <Badge tone="success">Vigente</Badge>;
}

function programRow(program: BreakProgram): HrRow {
  const until = program.valid_to === null ? 'sin fecha final' : formatDate(program.valid_to);
  const pauses = program.pauses_per_day;
  return {
    title: pauses === 1 ? '1 pausa por día' : `${String(pauses)} pausas por día`,
    detail: `Desde ${formatDate(program.valid_from)}, ${until}`,
    status: <StateBadge program={program} />,
    content: (
      <FactList
        facts={[
          { label: 'Duración mínima', value: minutesText(program.min_minutes) },
          {
            label: 'Horas sugeridas',
            value: program.suggested_times.map(formatSuggested).join(', '),
          },
          { label: 'Días', value: program.days.map((day) => WEEK[day - 1]).join(', ') },
          { label: 'Recordatorio', value: program.reminder ? 'Sí' : 'No' },
        ]}
      />
    ),
  };
}

export function BreaksProgram(): JSX.Element {
  const query = useSstQuery(PROGRAMS, breakProgramListResponseSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando el programa">
      {({ data }) => {
        const latest = [...data].sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0];
        return (
          <HrBlock id="programa" title="Programa" action={<NewProgram current={latest} />}>
            <HrRows
              label="Programas"
              items={data}
              empty="Aún no hay programa. Mientras tanto, los colaboradores ven que SST lo está preparando."
              keyOf={(program) => program.id}
              rowOf={programRow}
            />
            <HrNote>
              Las pausas son tiempo de trabajo y no se descuentan. A quien tiene una ausencia
              aprobada no se le programan ese día.
            </HrNote>
          </HrBlock>
        );
      }}
    </QueryState>
  );
}
