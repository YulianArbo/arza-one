'use client';

import {
  recordSessionAttendanceSchema,
  type InternalTraining,
  type InternalTrainingDetail,
} from '@arza/contracts';
import { Badge, FactList, SelectField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { bogotaToday } from '../crm/labels';
import { SupportButton } from '../files/support-button';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton, HrDialogForm } from '../hr/hr-dialog';
import type { HrField } from '../hr/hr-form';
import { TRAININGS } from './training-access';
import { ReportLink } from './training-links';
import { ProgressBadge, scoreText } from './training-parts';
import { PersonDetail } from './training-person';

// Seguimiento de una capacitación interna (B53): cuántos terminaron, quién falta, recordarles,
// registrar la asistencia de la sesión y cerrarla.

type PersonRow = InternalTrainingDetail['people'][number];

export function TrainingFigures({
  training,
}: {
  readonly training: InternalTraining;
}): JSX.Element {
  const { people, approved, in_progress: started, pending } = training.figures;
  return (
    <FactList
      facts={[
        { label: 'Les llega a', value: String(people) },
        { label: 'Terminaron', value: String(approved) },
        { label: 'En curso', value: String(started) },
        { label: 'Sin empezar', value: String(pending) },
      ]}
    />
  );
}

/** Quien la cargó o Talento Humano; al cerrarla, las cifras quedan fijas. */
export function CloseTraining({
  training,
}: {
  readonly training: InternalTraining;
}): JSX.Element | null {
  const api = useApiClient();
  const { id, title, version, stage, figures } = training;
  if (stage !== 'published') return null;
  const missing = figures.people - figures.approved;
  return (
    <HrActionButton
      label="Cerrar capacitación"
      pendingLabel="Cerrando…"
      ariaLabel={`Cerrar capacitación ${title}`}
      run={(csrfToken) =>
        api.post(`${TRAININGS}/${id}/actions/close`, { body: {}, csrfToken, version })
      }
      confirm={{
        title: `Cerrar ${title}`,
        description: `El informe queda definitivo, con su PDF, y no se puede volver a abrir. Personas que no han terminado: ${String(missing)}.`,
        confirmLabel: 'Sí, cerrar',
      }}
    />
  );
}

function Remind({ training }: { readonly training: InternalTrainingDetail }): JSX.Element | null {
  const api = useApiClient();
  const { id, version, figures, last_reminded_on: last } = training;
  if (figures.people === figures.approved) return null;
  if (last === bogotaToday()) return <p role="status">Hoy ya les recordó a quienes faltan.</p>;
  return (
    <HrActionButton
      variant="primary"
      label="Recordar a quienes faltan"
      pendingLabel="Enviando…"
      run={(csrfToken) =>
        api.post(`${TRAININGS}/${id}/actions/remind`, { body: {}, csrfToken, version })
      }
    />
  );
}

/** Una casilla por convocado, con lo que ya se había registrado. */
function attendedField(people: readonly PersonRow[]): HrField {
  return {
    key: 'attended',
    label: 'Asistieron',
    type: 'checkboxes',
    options: people.map(({ employee, position }) => ({
      value: employee.id,
      label: `${employee.name} · ${position}`,
    })),
    value: people
      .filter(({ attended }) => attended === true)
      .map(({ employee }) => employee.id)
      .join('\n'),
  };
}

function attendanceBody(people: readonly PersonRow[], attended = '') {
  const present = new Set(attended.split('\n'));
  return {
    attendance: people.map(({ employee }) => ({
      employee_id: employee.id,
      attended: present.has(employee.id),
    })),
  };
}

/** Desde el día de la sesión, con su soporte; se puede corregir adjuntándolo otra vez. */
function Attendance({ training }: { readonly training: InternalTrainingDetail }): JSX.Element {
  const api = useApiClient();
  const { id, version, people, scheduled_on: day } = training;
  const label = training.has_evidence ? 'Corregir asistencia' : 'Registrar asistencia';
  return (
    <HrDialogForm
      allowed={day !== null && day <= bogotaToday()}
      variant="outline"
      label={label}
      title={label}
      description="Marque quiénes asistieron. A quien asiste se le activa el cuestionario."
      fields={[attendedField(people)]}
      attachment={{
        key: 'evidence_file_id',
        label: 'Soporte: lista firmada, acta o foto (PDF o imagen)',
      }}
      schema={recordSessionAttendanceSchema}
      prepare={({ attended }) => attendanceBody(people, attended)}
      run={(body, csrfToken) =>
        api.post(`${TRAININGS}/${id}/actions/attendance`, { body, csrfToken, version })
      }
      submitLabel="Guardar asistencia"
    />
  );
}

/** Lo que lleva cada persona: a su ritmo, el material abierto; con fecha, la asistencia. */
function advanceText(training: InternalTrainingDetail, person: PersonRow): string {
  if (training.modality === 'self_paced') {
    return `Abrió ${String(person.opened_materials)} de ${String(training.materials.length)} materiales`;
  }
  if (person.attended === null) return 'Asistencia sin registrar';
  return person.attended ? 'Asistió' : 'No asistió';
}

function personRow(training: InternalTrainingDetail, person: PersonRow): HrRow {
  const score = scoreText(person);
  return {
    title: person.employee.name,
    detail: `${person.position} · ${person.area} · ${advanceText(training, person)}`,
    status: (
      <span className="flex flex-wrap gap-2">
        {score === null ? null : <Badge>{score}</Badge>}
        <ProgressBadge status={person.status} />
      </span>
    ),
    mark: person.status,
    content: person.attempts === 0 ? null : <PersonDetail training={training} person={person} />,
  };
}

const SHOWN = { all: 'Todas', missing: 'Las que faltan', approved: 'Las que terminaron' } as const;

function People({ training }: { readonly training: InternalTrainingDetail }): JSX.Element {
  const [shown, setShown] = useState<string>('all');
  const people = training.people.filter(
    ({ status }) => shown === 'all' || (status === 'approved') === (shown === 'approved'),
  );
  return (
    <>
      <SelectField
        id="ver-personas"
        label="Qué personas quiere ver"
        required={false}
        value={shown}
        onChange={(event) => {
          setShown(event.target.value);
        }}
        options={Object.entries(SHOWN).map(([value, label]) => ({ value, label }))}
      />
      <HrRows
        label="Personas"
        items={people}
        empty="No hay personas en esa lista."
        keyOf={({ employee }) => employee.id}
        rowOf={(person) => personRow(training, person)}
      />
    </>
  );
}

function OwnerActions({ training }: { readonly training: InternalTrainingDetail }): JSX.Element {
  return (
    <>
      <Remind training={training} />
      {training.modality === 'scheduled' ? <Attendance training={training} /> : null}
    </>
  );
}

export function TrainingFollowUp({
  training,
}: {
  readonly training: InternalTrainingDetail;
}): JSX.Element {
  const { stage, is_owner: isOwner } = training;
  return (
    <HrBlock id="seguimiento" title="Seguimiento">
      {stage === 'published' ? null : (
        <HrNote>
          {stage === 'closed'
            ? 'Está cerrada: las cifras ya no cambian.'
            : 'Se canceló: a las personas ya no les aparece pendiente.'}
        </HrNote>
      )}
      <TrainingFigures training={training} />
      <RowActions>
        {isOwner && stage === 'published' ? <OwnerActions training={training} /> : null}
        {training.has_evidence ? (
          <SupportButton
            path={`${TRAININGS}/${training.id}/evidence`}
            label="Abrir soporte"
            context="asistencia de la sesión"
          />
        ) : null}
        <ReportLink training={training} />
        <CloseTraining training={training} />
      </RowActions>
      <People training={training} />
    </HrBlock>
  );
}
