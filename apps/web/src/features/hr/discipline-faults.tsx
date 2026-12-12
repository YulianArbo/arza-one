'use client';

import {
  FAULT_SANCTIONS,
  FAULT_SEVERITIES,
  createDisciplinaryFaultSchema,
  disciplinaryFaultListResponseSchema,
  hrCreatedResponseSchema,
  updateDisciplinaryFaultSchema,
  type DisciplinaryFault,
} from '@arza/contracts';
import type { UseQueryResult } from '@tanstack/react-query';
import type { JSX } from 'react';
import type { z } from 'zod';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrDialogForm, HrList, HrSection, optionsOf } from './hr-dialog';
import type { HrField } from './hr-form';
import { useHrQuery } from './hr-queries';

// Faltas del Reglamento Interno de Trabajo (B51, E6.1, decisión 51). Talento humano las copia tal
// como las dice el reglamento vigente, con las sanciones que prevé. La citación solo imputa faltas
// de esta lista y la decisión solo impone una sanción prevista para las faltas probadas.

const FAULTS_PATH = '/v1/hr/disciplinary-faults';

export function useFaults(): UseQueryResult<z.infer<typeof disciplinaryFaultListResponseSchema>> {
  return useHrQuery(FAULTS_PATH, disciplinaryFaultListResponseSchema);
}

/** Las líneas marcadas de una lista de casillas. */
export function linesOf(value: string | undefined): string[] {
  return (value ?? '').split('\n').filter((line) => line !== '');
}

function faultFields(fault?: DisciplinaryFault): HrField[] {
  return [
    { key: 'article', label: 'Artículo y numeral del reglamento', value: fault?.article ?? '' },
    {
      key: 'description',
      label: 'Texto de la falta, como lo dice el reglamento',
      type: 'textarea',
      value: fault?.description ?? '',
    },
    {
      key: 'severity',
      label: 'Gravedad',
      options: optionsOf(FAULT_SEVERITIES),
      value: fault?.severity ?? '',
    },
    {
      key: 'sanctions',
      label: 'Sanciones que el reglamento prevé',
      type: 'checkboxes',
      options: optionsOf(FAULT_SANCTIONS),
    },
  ];
}

function NewFault(): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Registrar falta"
      title="Registrar una falta del reglamento"
      description="Copie el artículo y el texto tal como están en el Reglamento Interno de Trabajo vigente."
      fields={faultFields()}
      schema={createDisciplinaryFaultSchema}
      prepare={(values) => ({ ...values, sanctions: linesOf(values['sanctions']) })}
      run={(body, csrfToken) =>
        api.post(FAULTS_PATH, { body, csrfToken, schema: hrCreatedResponseSchema })
      }
      submitLabel="Registrar"
    />
  );
}

function EditFault({ fault }: { readonly fault: DisciplinaryFault }): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Editar"
      title={`Editar · ${fault.article}`}
      description="Marque de nuevo las sanciones. Una falta inactiva ya no se puede imputar."
      fields={[
        ...faultFields(fault),
        {
          key: 'active',
          label: 'Estado',
          options: [
            { value: 'true', label: 'Vigente' },
            { value: 'false', label: 'Inactiva' },
          ],
          value: String(fault.active),
        },
      ]}
      schema={updateDisciplinaryFaultSchema}
      prepare={(values) => ({
        ...values,
        sanctions: linesOf(values['sanctions']),
        active: values['active'] === 'true',
      })}
      run={(body, csrfToken) =>
        api.patch(`${FAULTS_PATH}/${fault.id}`, { body, csrfToken, version: fault.version })
      }
      submitLabel="Guardar"
    />
  );
}

export function FaultCatalog(): JSX.Element {
  const query = useFaults();
  return (
    <HrSection id="faltas" title="Faltas del reglamento interno">
      <NewFault />
      <QueryState query={query} loadingLabel="Cargando faltas">
        {({ data }) => (
          <HrList
            items={data}
            empty="Aún no hay faltas registradas: regístrelas antes de citar a descargos."
            keyOf={(fault) => fault.id}
            render={(fault) => (
              <>
                <span>
                  <strong>{fault.article}</strong> · {FAULT_SEVERITIES[fault.severity]}
                  {fault.active ? null : ' · Inactiva'}
                </span>
                <span>{fault.description}</span>
                <span>
                  Sanciones: {fault.sanctions.map((item) => FAULT_SANCTIONS[item]).join(', ')}
                </span>
                <EditFault fault={fault} />
              </>
            )}
          />
        )}
      </QueryState>
    </HrSection>
  );
}
