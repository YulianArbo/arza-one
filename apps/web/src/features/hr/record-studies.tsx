'use client';

import {
  experienceSchema,
  STUDY_LEVELS,
  studySchema,
  type Experience,
  type RecordSectionResponse,
  type Study,
} from '@arza/contracts';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { optionsOf } from './hr-dialog';
import type { HrField } from './hr-form';
import {
  RecordRows,
  SupportActions,
  VerificationLine,
  without,
  type RowsDefinition,
} from './record-rows';
import { emptyToNull, RecordTab, useSaveSection, type SectionContext } from './record-section';

// Estudios, cursos y experiencia laboral de la ficha (B52), con la verificación de su soporte.

const COMPUTED = ['verification', 'verified_by', 'verified_on'] as const;

const WRITE_OTHER = 'Elíjalo de la lista; si no aparece, escríbalo.';

function studyFields(row: Study | null): readonly HrField[] {
  return [
    { key: 'level', label: 'Nivel', options: optionsOf(STUDY_LEVELS), value: row?.level ?? '' },
    {
      key: 'title',
      label: 'Título o nombre del curso',
      suggest: 'programs',
      hint: WRITE_OTHER,
      value: row?.title ?? '',
    },
    {
      key: 'institution',
      label: 'Institución',
      suggest: 'institutions',
      hint: 'Colegios, SENA, institutos y universidades. Si no aparece, escríbala.',
      value: row?.institution ?? '',
    },
    {
      key: 'finished_on',
      label: 'Fecha de grado o de terminación',
      type: 'date',
      value: row?.finished_on ?? '',
    },
    {
      key: 'hours',
      label: 'Intensidad en horas (obligatoria si es un curso)',
      type: 'number',
      required: false,
      value: row?.hours === null || row === null ? '' : String(row.hours),
    },
  ];
}

const STUDIES: RowsDefinition<Study> = {
  id: 'estudios',
  title: 'Estudios y cursos',
  noun: 'estudio',
  empty: 'No hay estudios registrados.',
  schema: studySchema,
  nameOf: (row) => row.title,
  fields: studyFields,
  prepare: (values) => ({ ...values, hours: values['hours'] ? Number(values['hours']) : null }),
  withSupport: true,
  describe: (row) => (
    <>
      <p>
        <strong>{row.title}</strong> · {STUDY_LEVELS[row.level]}
      </p>
      <p className="text-sm">
        {row.institution} · {formatDate(row.finished_on)}
        {row.hours === null ? null : ` · ${String(row.hours)} horas`}
      </p>
    </>
  ),
};

function experienceFields(row: Experience | null): readonly HrField[] {
  return [
    { key: 'company', label: 'Empresa', value: row?.company ?? '' },
    {
      key: 'position',
      label: 'Cargo',
      suggest: 'occupations',
      hint: WRITE_OTHER,
      value: row?.position ?? '',
    },
    { key: 'starts_on', label: 'Desde', type: 'date', value: row?.starts_on ?? '' },
    {
      key: 'ends_on',
      label: 'Hasta (vacío si es el trabajo actual)',
      type: 'date',
      required: false,
      value: row?.ends_on ?? '',
    },
  ];
}

const EXPERIENCE: RowsDefinition<Experience> = {
  id: 'experiencia',
  title: 'Experiencia laboral',
  noun: 'experiencia',
  empty: 'No hay experiencia registrada.',
  schema: experienceSchema,
  nameOf: (row) => row.company,
  fields: experienceFields,
  prepare: (values) => emptyToNull(values, ['ends_on']),
  withSupport: true,
  describe: (row) => (
    <>
      <p>
        <strong>{row.company}</strong> · {row.position}
      </p>
      <p className="text-sm">
        {formatDate(row.starts_on)} a {row.ends_on === null ? 'hoy' : formatDate(row.ends_on)}
      </p>
    </>
  ),
};

type Verified = Extract<RecordSectionResponse, { section: 'studies' | 'experience' }>;

/** Estado de la verificación y botones del soporte de la fila. */
function verificationOf(context: SectionContext, { section, version, data }: Verified) {
  const find = (id: string) => data.find((row) => row.id === id);
  return {
    line: (id: string) => {
      const row = find(id);
      return row === undefined ? null : <VerificationLine row={row} />;
    },
    actions: (id: string, name: string) => {
      const row = find(id);
      if (row === undefined) return null;
      return <SupportActions {...{ context, section, version, row, name }} />;
    },
  };
}

export function StudiesTab(context: SectionContext): JSX.Element {
  return (
    <RecordTab employeeId={context.employeeId} section="studies">
      {(record) => <Studies context={context} record={record} />}
    </RecordTab>
  );
}

function Studies(props: {
  readonly context: SectionContext;
  readonly record: Extract<Verified, { section: 'studies' }>;
}): JSX.Element {
  const { context, record } = props;
  const save = useSaveSection(context.employeeId);
  const verification = verificationOf(context, record);
  return (
    <RecordRows
      {...STUDIES}
      editable={context.editable}
      rows={record.data.map((row) => without(row, COMPUTED))}
      store={(data, csrfToken) => save({ section: 'studies', data }, record.version, csrfToken)}
      status={(row) => verification.line(row.id)}
      actions={(row) => verification.actions(row.id, row.title)}
    />
  );
}

/** «2 años y 3 meses». */
export function monthsText(total: number): string {
  const years = Math.floor(total / 12);
  const months = total % 12;
  const parts = [
    years === 0 ? null : `${String(years)} ${years === 1 ? 'año' : 'años'}`,
    months === 0 && years > 0 ? null : `${String(months)} ${months === 1 ? 'mes' : 'meses'}`,
  ];
  return parts.filter((part) => part !== null).join(' y ');
}

export function ExperienceTab(context: SectionContext): JSX.Element {
  return (
    <RecordTab employeeId={context.employeeId} section="experience">
      {(record) => <Experiences context={context} record={record} />}
    </RecordTab>
  );
}

function Experiences(props: {
  readonly context: SectionContext;
  readonly record: Extract<Verified, { section: 'experience' }>;
}): JSX.Element {
  const { context, record } = props;
  const save = useSaveSection(context.employeeId);
  const verification = verificationOf(context, record);
  return (
    <RecordRows
      {...EXPERIENCE}
      note={`Experiencia total: ${monthsText(record.total_months)}. Los periodos que se cruzan se cuentan una vez.`}
      editable={context.editable}
      rows={record.data.map((row) => without(row, COMPUTED))}
      store={(data, csrfToken) => save({ section: 'experience', data }, record.version, csrfToken)}
      status={(row) => verification.line(row.id)}
      actions={(row) => verification.actions(row.id, row.company)}
    />
  );
}
