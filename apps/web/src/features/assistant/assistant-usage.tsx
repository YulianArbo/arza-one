'use client';

import {
  AI_OUTCOMES,
  AI_USE_CASES,
  aiRequestListResponseSchema,
  type AiRequestRow,
} from '@arza/contracts';
import { Badge, EmptyState, FactList, PageHeader, SelectField } from '@arza/ui';
import { useState, type JSX, type ReactNode } from 'react';

import { RecordTable } from '../../components/record-table';
import { QueryState } from '../administration/query-state';
import { bogotaMoment } from '../direction/direction-queries';
import type { HrRow } from '../hr/hr-block';
import { useAssistantQuery } from './assistant-queries';
import {
  INPUT_CLASS_LABELS,
  OUTCOME_LABELS,
  OUTCOME_TONES,
  REVIEW_LABELS,
  USE_CASE_LABELS,
} from './labels';

// Registro de usos del asistente (B47, ficha 17.21: caso de uso, modelo y resultado). No guarda la
// pregunta, el texto enviado ni la respuesta (decisión 5). Consultarlo también queda auditado.

const ALL = '';

function optionsOf(labels: Readonly<Record<string, string>>) {
  return [
    { value: ALL, label: 'Todos' },
    ...Object.entries(labels).map(([value, label]) => ({ value, label })),
  ];
}

function ResultBadge({ row }: { readonly row: AiRequestRow }): JSX.Element {
  return <Badge tone={OUTCOME_TONES[row.outcome]}>{OUTCOME_LABELS[row.outcome]}</Badge>;
}

/** Una celda por columna, en el orden de HEADERS. */
function usageCells(row: AiRequestRow): readonly ReactNode[] {
  return [
    bogotaMoment(row.created_at),
    row.user?.name ?? '—',
    USE_CASE_LABELS[row.use_case],
    <ResultBadge key="resultado" row={row} />,
    row.model,
    `${INPUT_CLASS_LABELS[row.input_class]} · ${String(row.input_chars)} caracteres · ${String(row.redactions)} datos borrados`,
    row.sources.length,
    row.review === null ? 'Sin decidir' : REVIEW_LABELS[row.review],
  ];
}

/** El mismo uso en el celular: arriba lo que identifica, al abrir lo demás. */
function usageRow(row: AiRequestRow): HrRow {
  const cells = usageCells(row);
  return {
    title: USE_CASE_LABELS[row.use_case],
    detail: `${row.user?.name ?? '—'} · ${bogotaMoment(row.created_at)}`,
    status: <ResultBadge row={row} />,
    content: (
      <FactList facts={HEADERS.map((label, index) => ({ label, value: cells[index] })).slice(4)} />
    ),
  };
}

const HEADERS = [
  'Fecha',
  'Persona',
  'Uso',
  'Resultado',
  'Modelo',
  'Lo que se envió',
  'Fuentes citadas',
  'Decisión',
];

function usagePath(useCase: string, outcome: string): string {
  const query = new URLSearchParams({
    ...(useCase === ALL ? {} : { use_case: useCase }),
    ...(outcome === ALL ? {} : { outcome }),
  }).toString();
  return query === '' ? '/v1/ai/requests' : `/v1/ai/requests?${query}`;
}

function UsageList({ path }: { readonly path: string }): JSX.Element {
  const list = useAssistantQuery(path, aiRequestListResponseSchema);
  return (
    <QueryState query={list} loadingLabel="Cargando el registro">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            title="Sin usos registrados"
            description="Aquí aparecerá cada uso del asistente."
          />
        ) : (
          <RecordTable
            label="Registro de usos"
            headers={HEADERS}
            items={data.data}
            keyOf={(row) => row.id}
            cellsOf={usageCells}
            rowOf={usageRow}
          />
        )
      }
    </QueryState>
  );
}

export function UsagePage(): JSX.Element {
  const [useCase, setUseCase] = useState(ALL);
  const [outcome, setOutcome] = useState(ALL);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Registro de usos del asistente"
        description="Quién usó el asistente, para qué, con qué modelo y qué resultado. No guarda las preguntas ni las respuestas."
      />
      <div className="flex flex-wrap gap-4">
        <SelectField
          id="registro-uso"
          label="Uso"
          required={false}
          value={useCase}
          options={optionsOf(AI_USE_CASES)}
          onChange={(event) => {
            setUseCase(event.target.value);
          }}
        />
        <SelectField
          id="registro-resultado"
          label="Resultado"
          required={false}
          value={outcome}
          options={optionsOf(AI_OUTCOMES)}
          onChange={(event) => {
            setOutcome(event.target.value);
          }}
        />
      </div>
      <UsageList path={usagePath(useCase, outcome)} />
    </div>
  );
}
