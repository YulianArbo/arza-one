'use client';

import {
  BREAK_FORMS,
  breakRecordListResponseSchema,
  breakRecordState,
  voidBreakSchema,
  type BreakRecord,
} from '@arza/contracts';
import { Badge, FactList, FormField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm } from '../hr/hr-dialog';
import { useSstQuery } from '../sst/sst-queries';
import { formatTime, minutesText } from './break-time';

// Registro de asistencia (B53): los mismos datos del Excel, con buscador y anulación con motivo.

function RecordBadge({ record }: { readonly record: BreakRecord }): JSX.Element {
  const label = breakRecordState(record);
  if (record.status === 'voided') return <Badge tone="destructive">{label}</Badge>;
  return <Badge tone={record.counts ? 'success' : 'neutral'}>{label}</Badge>;
}

function VoidBreak({ record }: { readonly record: BreakRecord }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed={record.status === 'done'}
      variant="outline"
      label="Anular"
      ariaLabel={`Anular la pausa de ${record.employee.name}`}
      title={`Anular la pausa de ${record.employee.name}`}
      description="La pausa sigue en el registro como anulada y deja de contar. No escriba datos de salud."
      fields={[{ key: 'reason', label: 'Por qué se anula', type: 'textarea' }]}
      schema={voidBreakSchema}
      run={(body, csrfToken) =>
        api.post(`/v1/sst/breaks/${record.id}/actions/void`, {
          body,
          csrfToken,
          version: record.version,
        })
      }
      submitLabel="Anular la pausa"
    />
  );
}

function RecordDetail({ record }: { readonly record: BreakRecord }): JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <FactList
        facts={[
          { label: 'Documento', value: record.document ?? 'N/A' },
          { label: 'Cargo', value: record.position },
          { label: 'Área / proceso', value: record.area },
          { label: 'Sede', value: record.site ?? 'N/A' },
          { label: 'Hora de inicio', value: formatTime(record.started_at) },
          { label: 'Hora de fin', value: formatTime(record.finished_at) },
          { label: 'Forma de registro', value: BREAK_FORMS[record.form] },
          { label: 'Constancia', value: 'Cuenta de ARZA ONE' },
          ...(record.void_reason === null
            ? []
            : [{ label: 'Por qué se anuló', value: record.void_reason }]),
        ]}
      />
      <RowActions>
        <VoidBreak record={record} />
      </RowActions>
    </div>
  );
}

function recordRow(record: BreakRecord): HrRow {
  return {
    title: record.employee.name,
    detail: `${record.activity}, ${formatTime(record.started_at)}, ${minutesText(record.minutes)}`,
    status: <RecordBadge record={record} />,
    mark: String(record.version),
    content: <RecordDetail record={record} />,
  };
}

/** Sin tildes ni mayúsculas, para buscar como se escribe a la carrera. */
function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es-CO');
}

function matches(record: BreakRecord, search: string): boolean {
  const { employee, document, area, activity } = record;
  return plain([employee.name, document ?? '', area, activity].join(' ')).includes(plain(search));
}

export function BreaksRecord({ date }: { readonly date: string }): JSX.Element {
  const [search, setSearch] = useState('');
  const query = useSstQuery(`/v1/sst/breaks?date=${date}`, breakRecordListResponseSchema);
  return (
    <HrBlock id="registro-pausas" title={`Registro del ${formatDate(date)}`}>
      <HrNote>
        La constancia de cada pausa es la cuenta con la que la persona ingresó y la hora del
        servidor.
      </HrNote>
      <FormField
        id="buscar-pausa"
        label="Buscar"
        required={false}
        type="search"
        hint="Por nombre, documento, área o actividad."
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <QueryState query={query} loadingLabel="Cargando el registro">
        {({ data }) => (
          <HrRows
            label="Registro de pausas"
            items={data.filter((record) => matches(record, search.trim()))}
            empty={
              data.length === 0
                ? 'Ese día no tiene pausas registradas.'
                : 'Ninguna pausa coincide con la búsqueda.'
            }
            keyOf={(record) => record.id}
            rowOf={recordRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
