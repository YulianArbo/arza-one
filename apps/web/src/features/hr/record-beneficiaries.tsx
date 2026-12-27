'use client';

import {
  BENEFICIARY_RELATIONSHIPS,
  beneficiarySchema,
  personalRecordSchema,
  type Beneficiary,
  type PersonalRecord,
  type RecordSectionResponse,
} from '@arza/contracts';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { useCatalog } from '../organization/queries';
import { HrActionButton, HrDialogForm, HrList, HrSection, optionsOf } from './hr-dialog';
import type { HrField } from './hr-form';
import { useSaveSection, type SectionContext } from './record-section';

// Beneficiarios de EPS y caja de compensación (B52). Se guardan con los datos personales.

type Personal = Extract<RecordSectionResponse, { section: 'personal' }>;

/** Los datos ya completos, o null mientras falte alguno obligatorio. */
function completeRecord(data: Personal['data']): PersonalRecord | null {
  const parsed = personalRecordSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

function useBeneficiaryFields(): readonly HrField[] {
  const types = useCatalog('identification_types').data?.items ?? [];
  return [
    { key: 'name', label: 'Nombre completo' },
    { key: 'relationship', label: 'Parentesco', options: optionsOf(BENEFICIARY_RELATIONSHIPS) },
    {
      key: 'id_type',
      label: 'Tipo de documento',
      options: types
        .filter((item) => item.is_active)
        .map((item) => ({ value: item.code, label: item.label })),
    },
    { key: 'id_number', label: 'Número de documento' },
    { key: 'birth_date', label: 'Fecha de nacimiento', type: 'date' },
  ];
}

interface BeneficiariesProps {
  readonly context: SectionContext;
  readonly record: Personal;
}

function Notices(props: BeneficiariesProps & { readonly complete: boolean }): JSX.Element {
  return (
    <>
      {props.record.minors_hidden ? (
        <p>Hay beneficiarios menores de edad que solo ve quien consulta la historia laboral.</p>
      ) : null}
      {props.context.editable && !props.complete ? (
        <p>Complete primero los datos personales obligatorios para agregar beneficiarios.</p>
      ) : null}
    </>
  );
}

type Store = (beneficiaries: Beneficiary[], csrfToken: string) => Promise<unknown>;

function AddBeneficiary(props: {
  readonly allowed: boolean;
  readonly people: readonly Beneficiary[];
  readonly store: Store;
}): JSX.Element {
  return (
    <HrDialogForm
      allowed={props.allowed}
      label="Agregar beneficiario"
      title="Agregar beneficiario"
      description="Los datos de los hijos menores de edad son de protección especial: registre solo los que se afilian."
      fields={useBeneficiaryFields()}
      schema={beneficiarySchema}
      run={(person, csrfToken) => props.store([...props.people, person], csrfToken)}
      submitLabel="Guardar beneficiario"
    />
  );
}

function PersonLine({ person }: { readonly person: Beneficiary }): JSX.Element {
  return (
    <span>
      <strong>{person.name}</strong> · {BENEFICIARY_RELATIONSHIPS[person.relationship]} ·{' '}
      {person.id_type} {person.id_number} · {formatDate(person.birth_date)}
    </span>
  );
}

export function Beneficiaries({ context, record }: BeneficiariesProps): JSX.Element {
  const save = useSaveSection(context.employeeId);
  const complete = completeRecord(record.data);
  const editable = context.editable && complete !== null && !record.minors_hidden;
  const people = record.data.beneficiaries ?? [];
  const store: Store = (beneficiaries, csrfToken) => {
    if (complete === null) return Promise.resolve();
    const data = { ...complete, beneficiaries };
    return save({ section: 'personal', data }, record.version, csrfToken);
  };
  return (
    <HrSection id="beneficiarios" title="Beneficiarios de EPS y caja de compensación">
      <Notices context={context} record={record} complete={complete !== null} />
      <AddBeneficiary allowed={editable} people={people} store={store} />
      <HrList
        items={people}
        empty="No hay beneficiarios registrados."
        keyOf={(person) => `${person.id_type}-${person.id_number}`}
        render={(person) => (
          <>
            <PersonLine person={person} />
            {editable ? (
              <HrActionButton
                label="Quitar"
                pendingLabel="Quitando…"
                ariaLabel={`Quitar a ${person.name}`}
                run={(csrfToken) =>
                  store(
                    people.filter((item) => item !== person),
                    csrfToken,
                  )
                }
              />
            ) : null}
          </>
        )}
      />
    </HrSection>
  );
}
