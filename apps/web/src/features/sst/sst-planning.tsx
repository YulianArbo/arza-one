'use client';

import {
  CONSEQUENCE_LEVELS,
  DEFICIENCY_LEVELS,
  EXPOSURE_LEVELS,
  HAZARD_CLASSES,
  HAZARD_RISK_ACCEPTABILITY,
  hazardListResponseSchema,
  saveHazardSchema,
  sstCreatedResponseSchema,
  type Hazard,
} from '@arza/contracts';
import { Badge, FactList, PageHeader } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, type HrRow } from '../hr/hr-block';
import { HrDialogForm, optionsOf, orNull } from '../hr/hr-dialog';
import { usePermissions } from '../session/permissions';
import { usePositions, useProcesses, useSites } from './sst-options';
import { useSstQuery } from './sst-queries';

// Matriz de peligros con la metodología GTC 45 (B37, decisión 3). Quien la diligencia indica los
// niveles; la plataforma calcula el nivel de riesgo y su aceptabilidad. Desde el B51 (E7) cada peligro
// dice a qué cargos aplica y, si se indican, en qué sedes.

const LEVEL_TONE = { I: 'destructive', II: 'warning', III: 'info', IV: 'success' } as const;

function levelOptions(levels: Readonly<Record<number, string>>) {
  return Object.entries(levels)
    .sort(([a], [b]) => Number(b) - Number(a))
    .map(([value, label]) => ({ value, label: `${value} · ${label}` }));
}

interface Choice {
  readonly value: string;
  readonly label: string;
}

/** Niveles de la GTC 45 con los que se calcula el riesgo. */
const LEVEL_FIELDS = [
  {
    key: 'deficiency',
    label: 'Nivel de deficiencia',
    help: 'Qué tan mal controlado está el peligro (GTC 45).',
    options: levelOptions(DEFICIENCY_LEVELS),
  },
  {
    key: 'exposure',
    label: 'Nivel de exposición',
    help: 'Con qué frecuencia la persona está expuesta al peligro (GTC 45).',
    options: levelOptions(EXPOSURE_LEVELS),
  },
  {
    key: 'consequence',
    label: 'Nivel de consecuencia',
    options: levelOptions(CONSEQUENCE_LEVELS),
  },
];

function hazardFields(
  processes: readonly Choice[],
  positions: readonly Choice[],
  sites: readonly Choice[],
) {
  return [
    { key: 'process_id', label: 'Proceso', options: processes },
    {
      key: 'position_ids',
      label: 'Cargos expuestos',
      type: 'checkboxes' as const,
      options: positions,
    },
    {
      key: 'site_ids',
      label: 'Sedes donde aplica (sin marcar: todas)',
      type: 'checkboxes' as const,
      options: sites,
    },
    { key: 'activity', label: 'Actividad o tarea' },
    {
      key: 'hazard_class',
      label: 'Clase de peligro',
      help: 'Físico, químico, biológico, biomecánico, psicosocial, de seguridad o natural.',
      options: optionsOf(HAZARD_CLASSES),
    },
    { key: 'hazard', label: 'Descripción del peligro' },
    { key: 'effects', label: 'Efectos posibles' },
    { key: 'existing_controls', label: 'Controles existentes (opcional)' },
    ...LEVEL_FIELDS,
    { key: 'proposed_controls', label: 'Controles propuestos (opcional)' },
    { key: 'review_on', label: 'Próxima revisión', type: 'date' as const },
  ];
}

/** Valores de una lista de casillas, que llegan uno por línea. */
function listOf(value: string | undefined): string[] {
  return (value ?? '').split('\n').filter((entry) => entry !== '');
}

function hazardBody(values: Record<string, string>) {
  return {
    ...values,
    position_ids: listOf(values['position_ids']),
    site_ids: listOf(values['site_ids']),
    routine: true,
    existing_controls: orNull(values['existing_controls']),
    proposed_controls: orNull(values['proposed_controls']),
    deficiency: Number(values['deficiency']),
    exposure: Number(values['exposure']),
    consequence: Number(values['consequence']),
  };
}

function NewHazard(): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const processes = useProcesses();
  const positions = usePositions();
  const sites = useSites();
  return (
    <HrDialogForm
      allowed={canAll('sst.hazard.manage')}
      label="Agregar peligro"
      title="Agregar un peligro a la matriz"
      description="Indique los niveles de la GTC 45; la plataforma calcula el nivel de riesgo."
      fields={hazardFields(processes, positions, sites)}
      schema={saveHazardSchema}
      prepare={hazardBody}
      run={(body, csrfToken) =>
        api.post('/v1/sst/hazards', { body, csrfToken, schema: sstCreatedResponseSchema })
      }
      submitLabel="Agregar"
    />
  );
}

function namesOf(refs: readonly { readonly name: string }[]): string {
  return refs.map(({ name }) => name).join(', ');
}

function hazardRow(item: Hazard): HrRow {
  return {
    title: item.activity,
    detail: `${item.process.name} · ${HAZARD_CLASSES[item.hazard_class]}`,
    status: (
      <Badge tone={LEVEL_TONE[item.risk_level]}>
        Nivel {item.risk_level} ({String(item.risk)}) · {HAZARD_RISK_ACCEPTABILITY[item.risk_level]}
      </Badge>
    ),
    content: (
      <FactList
        facts={[
          { label: 'Peligro', value: item.hazard },
          { label: 'Efectos', value: item.effects },
          {
            label: 'Cargos',
            value: item.positions.length === 0 ? 'Sin indicar' : namesOf(item.positions),
          },
          { label: 'Sedes', value: item.sites.length === 0 ? 'Todas' : namesOf(item.sites) },
          { label: 'Revisión', value: formatDate(item.review_on) },
        ]}
      />
    ),
  };
}

export function SstHazards(): JSX.Element {
  const query = useSstQuery('/v1/sst/hazards', hazardListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Matriz de peligros"
        description="Metodología GTC 45: del riesgo más alto al más bajo. Valores por validar con el responsable del SG-SST."
      />
      <HrBlock id="peligros" title="Peligros identificados" action={<NewHazard />}>
        <QueryState query={query} loadingLabel="Cargando la matriz">
          {({ data }) => (
            <HrRows
              label="Peligros identificados"
              items={data}
              empty="La matriz aún no tiene peligros."
              keyOf={(item) => item.id}
              rowOf={hazardRow}
            />
          )}
        </QueryState>
      </HrBlock>
    </div>
  );
}
