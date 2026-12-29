'use client';

import {
  DOCUMENT_SEX,
  EDUCATION_LEVELS,
  MARITAL_STATUS,
  MILITARY_STATUS,
  personalRecordSchema,
  type Beneficiary,
  type RecordSectionResponse,
} from '@arza/contracts';
import { FactGroups, type Fact } from '@arza/ui';
import { useState, type JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { NewRecord } from '../finance/ledger-ui';
import {
  EMPTY_LOCATION,
  LocationFields,
  type LocationValues,
} from '../organization/location-fields';
import { HrBlock } from './hr-block';
import { optionsOf } from './hr-dialog';
import { HrForm, type HrField } from './hr-form';
import { Beneficiaries } from './record-beneficiaries';
import {
  emptyToNull,
  RecordTab,
  useSaveSection,
  VOLUNTARY_HELP,
  type SectionContext,
} from './record-section';

// Datos personales de la ficha (B52). El nombre, el documento y la cuenta de nómina se cambian con
// una solicitud y su soporte, como en Mi perfil.

type Personal = Extract<RecordSectionResponse, { section: 'personal' }>;

const VOLUNTARY = ['marital_status', 'military_status'];
const RECOMMENDED = ['personal_email', 'education_level'];

function label(labels: Readonly<Record<string, string>>, key: string | null | undefined) {
  return key === null || key === undefined ? null : (labels[key] ?? key);
}

function day(value: string | undefined): string | null {
  return value === undefined ? null : formatDate(value);
}

type FactRow = readonly [label: string, value: string | null | undefined];

function facts(rows: readonly FactRow[]): readonly Fact[] {
  return rows.map(([name, value]) => ({ label: name, value }));
}

function contactFacts({ data, place }: Personal): readonly Fact[] {
  return facts([
    ['Dirección', data.address],
    ['Municipio de residencia', place],
    ['Localidad o comuna', data.zone],
    [data.rural_area ? 'Vereda' : 'Barrio', data.rural_area ?? data.neighborhood],
    ['Celular o teléfono personal', data.personal_phone],
  ]);
}

/** Lo que se recomienda tener y lo que la persona decide si responde. */
function optionalFacts(data: Personal['data']): readonly Fact[] {
  const emergency = data.emergency_contact;
  return facts([
    ['Correo personal', data.personal_email],
    ['Contacto de emergencia', emergency ? `${emergency.name} · ${emergency.phone}` : null],
    ['Nivel educativo', label(EDUCATION_LEVELS, data.education_level)],
    ['Estado civil (voluntario)', label(MARITAL_STATUS, data.marital_status)],
    ['Situación militar (voluntario)', label(MILITARY_STATUS, data.military_status)],
  ]);
}

function PersonalFacts({ record }: { readonly record: Personal }): JSX.Element {
  const { data, identity } = record;
  const document = [identity.id_type_label, identity.id_number].filter((part) => part !== null);
  return (
    <FactGroups
      marks
      groups={[
        {
          title: 'Identidad',
          facts: facts([
            ['Nombres', identity.first_name],
            ['Apellidos', identity.last_name],
            ['Documento', document.length === 0 ? null : document.join(' ')],
            [
              'Expedición',
              data.id_issued_on && `${formatDate(data.id_issued_on)}, ${data.id_issued_at ?? ''}`,
            ],
            ['Nacimiento', day(data.birth_date)],
            ['Sexo según el documento', label(DOCUMENT_SEX, data.sex)],
            ['Nacionalidad', data.nationality],
          ]),
        },
        { title: 'Contacto y residencia', facts: contactFacts(record) },
        { title: 'Recomendables y voluntarios', facts: optionalFacts(data) },
      ]}
    />
  );
}

function personalFields(data: Personal['data']): readonly HrField[] {
  return [
    {
      key: 'id_issued_on',
      label: 'Fecha de expedición del documento',
      type: 'date',
      value: data.id_issued_on ?? '',
    },
    {
      key: 'id_issued_at',
      label: 'Lugar de expedición del documento',
      suggest: 'municipalities',
      hint: 'Elija el municipio; queda con su departamento. Si es otro país, escriba la ciudad y el país.',
      value: data.id_issued_at ?? '',
    },
    { key: 'birth_date', label: 'Fecha de nacimiento', type: 'date', value: data.birth_date ?? '' },
    {
      key: 'sex',
      label: 'Sexo según el documento',
      options: optionsOf(DOCUMENT_SEX),
      value: data.sex ?? '',
    },
    { key: 'nationality', label: 'Nacionalidad', value: data.nationality ?? 'Colombiana' },
    {
      key: 'personal_phone',
      label: 'Celular o teléfono personal',
      value: data.personal_phone ?? '',
    },
    { key: 'address', label: 'Dirección de residencia', value: data.address ?? '' },
    ...recommendedFields(data),
    ...voluntaryFields(data),
  ];
}

function recommendedFields(data: Personal['data']): readonly HrField[] {
  const emergency = data.emergency_contact;
  return [
    {
      key: 'personal_email',
      label: 'Correo personal (recomendable)',
      type: 'email',
      required: false,
      value: data.personal_email ?? '',
    },
    {
      key: 'emergency_name',
      label: 'Contacto de emergencia: nombre (recomendable)',
      required: false,
      value: emergency?.name ?? '',
    },
    {
      key: 'emergency_phone',
      label: 'Contacto de emergencia: teléfono (recomendable)',
      required: false,
      value: emergency?.phone ?? '',
    },
    {
      key: 'education_level',
      label: 'Nivel educativo (recomendable)',
      required: false,
      options: optionsOf(EDUCATION_LEVELS),
      value: data.education_level ?? '',
    },
  ];
}

function voluntaryFields(data: Personal['data']): readonly HrField[] {
  return [
    {
      key: 'marital_status',
      label: 'Estado civil (voluntario)',
      hint: VOLUNTARY_HELP,
      required: false,
      options: optionsOf(MARITAL_STATUS),
      value: data.marital_status ?? '',
    },
    {
      key: 'military_status',
      label: 'Situación militar (voluntario)',
      hint: 'No se exige para vincular (Ley 1780 de 2016, artículo 20).',
      required: false,
      options: optionsOf(MILITARY_STATUS),
      value: data.military_status ?? '',
    },
  ];
}

function personalBody(
  values: Record<string, string>,
  location: LocationValues,
  beneficiaries: readonly Beneficiary[],
) {
  const { emergency_name: name = '', emergency_phone: phone = '', ...rest } = values;
  const orNull = (text: string) => (text === '' ? null : text);
  return {
    ...emptyToNull(rest, [...VOLUNTARY, ...RECOMMENDED]),
    emergency_contact: name === '' && phone === '' ? null : { name, phone },
    municipality_code: location.municipalityCode,
    zone: orNull(location.zone),
    neighborhood: orNull(location.neighborhood),
    rural_area: orNull(location.ruralArea),
    beneficiaries,
  };
}

function PersonalForm(props: {
  readonly record: Personal;
  readonly employeeId: string;
  readonly onDone: () => void;
}): JSX.Element {
  const { data, version } = props.record;
  const save = useSaveSection(props.employeeId);
  const [location, setLocation] = useState<LocationValues>({
    ...EMPTY_LOCATION,
    municipalityCode: data.municipality_code ?? '',
    zone: data.zone ?? '',
    neighborhood: data.neighborhood ?? '',
    ruralArea: data.rural_area ?? '',
  });
  return (
    <HrForm
      fields={personalFields(data)}
      schema={personalRecordSchema}
      prepare={(values) => personalBody(values, location, data.beneficiaries ?? [])}
      run={(input, csrfToken) => save({ section: 'personal', data: input }, version, csrfToken)}
      label="Guardar datos personales"
      onDone={props.onDone}
    >
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 font-medium">Lugar de residencia</legend>
        <LocationFields
          idPrefix="hr-residencia"
          values={location}
          onChange={setLocation}
          required
        />
      </fieldset>
    </HrForm>
  );
}

function EditPersonal(props: {
  readonly context: SectionContext;
  readonly record: Personal;
}): JSX.Element {
  const { context, record } = props;
  return (
    <NewRecord
      allowed={context.editable}
      label="Editar datos personales"
      title="Datos personales"
      description="El asterisco marca lo obligatorio. El nombre, el documento y la cuenta de nómina se cambian con una solicitud y su soporte."
    >
      {(close) => <PersonalForm record={record} employeeId={context.employeeId} onDone={close} />}
    </NewRecord>
  );
}

export function PersonalTab(context: SectionContext): JSX.Element {
  return (
    <RecordTab employeeId={context.employeeId} section="personal">
      {(record) => (
        <div className="flex flex-col gap-8">
          <HrBlock
            card
            id="datos-personales"
            title="Datos personales"
            action={<EditPersonal context={context} record={record} />}
          >
            <PersonalFacts record={record} />
          </HrBlock>
          <Beneficiaries context={context} record={record} />
        </div>
      )}
    </RecordTab>
  );
}
