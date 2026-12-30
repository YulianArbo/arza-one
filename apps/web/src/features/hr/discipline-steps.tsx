'use client';

import {
  DISCIPLINARY_DECISIONS,
  HEARING_MODES,
  citeDisciplinarySchema,
  decideDisciplinarySchema,
  notifyDisciplinarySchema,
  recordHearingSchema,
  type DisciplinaryCase,
  type DisciplinarySummary,
} from '@arza/contracts';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { bogotaToday } from '../crm/labels';
import { linesOf, useFaults } from './discipline-faults';
import { HrDialogForm, optionsOf, orNull } from './hr-dialog';

// Los pasos del proceso disciplinario para Talento humano (B51, E6.1): citar con faltas y pruebas,
// registrar la notificación impresa, la diligencia y la decisión motivada. La API vuelve a revisar
// cada regla: el término de defensa, las faltas del reglamento y la sanción permitida.

type StepPost = (action: string, body: object, csrfToken: string) => Promise<unknown>;

interface StepProps {
  readonly summary: DisciplinarySummary;
  readonly post: StepPost;
}

function CiteStep(props: StepProps): JSX.Element | null {
  const faults = useFaults().data?.data.filter((fault) => fault.active) ?? [];
  const status = props.summary.status;
  return (
    <HrDialogForm
      allowed={status === 'opened' || status === 'cited'}
      variant={status === 'cited' ? 'outline' : 'primary'}
      label={status === 'cited' ? 'Citar de nuevo' : 'Citar a descargos'}
      title={`Comunicación de apertura y citación · ${props.summary.code}`}
      description="El colaborador tendrá al menos 5 días hábiles completos desde que reciba la citación. Citar de nuevo exige notificar de nuevo."
      fields={[
        { key: 'hearing_on', label: 'Fecha de la diligencia de descargos', type: 'date' },
        { key: 'hearing_time', label: 'Hora (por ejemplo 09:30)', type: 'time' },
        { key: 'hearing_place', label: 'Lugar o enlace de la diligencia' },
        {
          key: 'fault_ids',
          label: 'Faltas del reglamento que presuntamente se configuran',
          type: 'checkboxes',
          options: faults.map((fault) => ({ value: fault.id, label: fault.article })),
        },
      ]}
      attachments={[{ key: 'evidence_file_ids', label: 'Pruebas que se trasladan', max: 20 }]}
      schema={citeDisciplinarySchema}
      prepare={(values) => ({ ...values, fault_ids: linesOf(values['fault_ids']) })}
      run={(body, csrfToken) => props.post('cite', body, csrfToken)}
      submitLabel="Citar"
    />
  );
}

function NotifyStep(props: StepProps): JSX.Element | null {
  return (
    <HrDialogForm
      allowed={props.summary.status === 'cited'}
      variant="outline"
      label="Registrar entrega impresa"
      title={`Notificación impresa · ${props.summary.code}`}
      description="Úselo solo si entregó la citación impresa. Adjunte el recibido firmado por el colaborador."
      fields={[
        { key: 'notified_on', label: 'Fecha de entrega', type: 'date', value: bogotaToday() },
      ]}
      attachment={{ key: 'receipt_file_id', label: 'Recibido firmado' }}
      schema={notifyDisciplinarySchema}
      run={(body, csrfToken) => props.post('notify', body, csrfToken)}
      submitLabel="Registrar"
    />
  );
}

function HearingStep(props: StepProps): JSX.Element | null {
  return (
    <HrDialogForm
      allowed={props.summary.status === 'cited'}
      label="Registrar diligencia"
      title={`Diligencia de descargos · ${props.summary.code}`}
      description="Si fueron verbales, adjunte el acta firmada; si no se presentó, la constancia firmada."
      fields={[
        { key: 'mode', label: 'Cómo se defendió', options: optionsOf(HEARING_MODES) },
        {
          key: 'statement',
          label: 'Resumen de los descargos verbales',
          required: false,
          type: 'textarea',
        },
        { key: 'union_representatives', label: 'Representantes sindicales presentes (opcional)' },
        { key: 'adjustments', label: 'Ajustes razonables aplicados (opcional)' },
      ]}
      attachments={[
        { key: 'hearing_record_file_id', label: 'Acta o constancia firmada' },
        { key: 'evidence_file_ids', label: 'Pruebas que aportó en la diligencia', max: 10 },
      ]}
      schema={recordHearingSchema}
      prepare={(values) => ({
        ...values,
        statement: orNull(values['statement']),
        union_representatives: orNull(values['union_representatives']),
        adjustments: orNull(values['adjustments']),
      })}
      run={(body, csrfToken) => props.post('hearing', body, csrfToken)}
      submitLabel="Registrar"
    />
  );
}

function DecideStep(props: StepProps & { readonly detail: DisciplinaryCase | null }) {
  const faults = props.detail?.faults ?? [];
  return (
    <HrDialogForm
      allowed={props.summary.status === 'heard' && props.detail !== null}
      label="Decidir"
      title={`Decisión motivada · ${props.summary.code}`}
      description="Valore las pruebas y los descargos. Solo puede imponer una sanción que el reglamento prevé para las faltas probadas; sin faltas probadas, archive."
      fields={[
        {
          key: 'proven_fault_ids',
          label: 'Faltas probadas',
          type: 'checkboxes',
          options: faults.map((fault) => ({ value: fault.id, label: fault.article })),
        },
        { key: 'decision', label: 'Decisión', options: optionsOf(DISCIPLINARY_DECISIONS) },
        { key: 'suspension_days', label: 'Días de suspensión', required: false, type: 'number' },
        {
          key: 'suspension_starts_on',
          label: 'Inicio de la suspensión',
          required: false,
          type: 'date',
        },
        { key: 'reasoning', label: 'Motivación', type: 'textarea' },
      ]}
      schema={decideDisciplinarySchema}
      prepare={(values) => {
        const suspension = values['decision'] === 'suspension';
        return {
          ...values,
          proven_fault_ids: linesOf(values['proven_fault_ids']),
          suspension_days: suspension ? Number(values['suspension_days']) : null,
          suspension_starts_on: suspension ? orNull(values['suspension_starts_on']) : null,
        };
      }}
      run={(body, csrfToken) => props.post('decide', body, csrfToken)}
      submitLabel="Registrar decisión"
    />
  );
}

export function Steps(props: {
  readonly summary: DisciplinarySummary;
  readonly detail: DisciplinaryCase | null;
}): JSX.Element {
  const api = useApiClient();
  const { summary } = props;
  const path = `/v1/hr/disciplinary-cases/${summary.id}/actions`;
  const post: StepPost = (action, body, csrfToken) =>
    api.post(`${path}/${action}`, { body, csrfToken, version: summary.version });
  return (
    <>
      <CiteStep summary={summary} post={post} />
      <NotifyStep summary={summary} post={post} />
      <HearingStep summary={summary} post={post} />
      <DecideStep summary={summary} post={post} detail={props.detail} />
    </>
  );
}
