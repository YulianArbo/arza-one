'use client';

import {
  COOKIE_CATEGORIES,
  COOKIE_RETENTION_YEARS,
  type CookieConsentListResponse,
  type CookieReport,
} from '@arza/contracts';
import { EmptyState } from '@arza/ui';
import { useState, type JSX } from 'react';

import { plainRow, RecordTable } from '../../components/record-table';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { HrBlock } from '../hr/hr-block';
import { TextInput } from '../projects/form-bits';
import { useCookieConsents } from './request-queries';

// Privacidad › Cookies (B42; B41, decisión 4; numeral 20.4): cuántos visitantes aceptaron cada
// categoría, con qué versión de la política, y las últimas elecciones. Se conservan tres años.

function monthStart(): string {
  return `${bogotaToday().slice(0, 8)}01`;
}

function categoryLabel(category: string): string {
  const found = (COOKIE_CATEGORIES as Readonly<Record<string, { readonly label: string }>>)[
    category
  ];
  return found?.label ?? category;
}

function CountTable(props: {
  readonly label: string;
  readonly headers: readonly [string, string];
  readonly rows: readonly (readonly [string, number])[];
}): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="font-medium">{props.label}</h3>
      <RecordTable
        label={props.label}
        headers={props.headers}
        items={props.rows}
        keyOf={(row) => row[0]}
        cellsOf={(row) => row}
        rowOf={(row) => ({ title: row[0], status: row[1] })}
      />
    </div>
  );
}

const CHOICE_HEADERS = ['Fecha', 'Navegador', 'Versión', 'Categorías', 'IP'];

function choiceCells(row: CookieConsentListResponse['data'][number]): string[] {
  return [
    formatDateTime(row.decided_at),
    `${row.visitor}…`,
    String(row.policy_version),
    row.categories.map(categoryLabel).join(', '),
    row.ip_truncated ?? '—',
  ];
}

function Summary({ report }: { readonly report: CookieReport }): JSX.Element {
  if (report.total === 0) {
    return (
      <EmptyState title="Sin elecciones en el periodo" description="Pruebe con otras fechas." />
    );
  }
  return (
    <HrBlock
      id="cookies-resumen"
      title={`${String(report.total)} elecciones · ${String(report.only_necessary)} rechazaron las no necesarias`}
      card
    >
      <div className="grid gap-4 md:grid-cols-2">
        <CountTable
          label="Aceptación por categoría"
          headers={['Categoría', 'Visitantes']}
          rows={report.by_category.map((item) => [categoryLabel(item.category), item.count])}
        />
        <CountTable
          label="Elecciones por versión de la política"
          headers={['Versión', 'Elecciones']}
          rows={report.by_version.map((item) => [
            `Versión ${String(item.policy_version)}`,
            item.count,
          ])}
        />
      </div>
    </HrBlock>
  );
}

export function CookiesPanel(): JSX.Element {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(bogotaToday());
  const { list, report } = useCookieConsents(from, to);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <TextInput id="cookies-desde" label="Desde" type="date" value={from} onValue={setFrom} />
        <TextInput id="cookies-hasta" label="Hasta" type="date" value={to} onValue={setTo} />
      </div>
      <p className="text-sm text-muted-foreground">
        Las elecciones se guardan {COOKIE_RETENTION_YEARS} años con la versión de la política, las
        categorías y la dirección IP recortada; después se borran solas.
      </p>
      <QueryState query={report} loadingLabel="Calculando el resumen">
        {(found) => <Summary report={found} />}
      </QueryState>
      <QueryState query={list} loadingLabel="Cargando las elecciones">
        {(page) => (
          <HrBlock id="cookies-ultimas" title="Últimas elecciones del periodo">
            <RecordTable
              label="Últimas elecciones del periodo"
              headers={CHOICE_HEADERS}
              items={page.data}
              keyOf={(row) => row.id}
              cellsOf={choiceCells}
              rowOf={(row) => plainRow(CHOICE_HEADERS, choiceCells(row))}
            />
          </HrBlock>
        )}
      </QueryState>
    </div>
  );
}
