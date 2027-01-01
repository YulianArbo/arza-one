'use client';

import {
  createTrainingPartnerSchema,
  hrCreatedResponseSchema,
  TRAINING_PARTNER_STATUS,
  trainingPartnerListResponseSchema,
  updateTrainingPartnerSchema,
  type TrainingPartner,
  type UpdateTrainingPartner,
} from '@arza/contracts';
import { Badge, FormField } from '@arza/ui';
import { useState, type JSX } from 'react';
import { z } from 'zod';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { NewRecord } from '../finance/ledger-ui';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm, optionsOf, orNull } from '../hr/hr-dialog';
import { HrForm, type HrField } from '../hr/hr-form';
import { useHrQuery } from '../hr/hr-queries';
import { useParties } from '../parties/queries';

// Entidades aliadas (B53): son terceros ya registrados; aquí solo se lleva su convenio. «Vencido»
// no se escoge: sale de la fecha final.

export const PARTNERS = '/v1/hr/training-partners';

const AGREEMENT_FILE = { key: 'agreement_file_id', accept: 'application/pdf' } as const;

function agreementFields(partner?: TrainingPartner): HrField[] {
  const { talking, in_force } = TRAINING_PARTNER_STATUS;
  return [
    {
      key: 'status',
      label: 'Estado',
      options: optionsOf({ talking, in_force }),
      value: partner === undefined || partner.status === 'talking' ? 'talking' : 'in_force',
    },
    {
      key: 'agreement_ends_on',
      label: 'Fecha final del convenio (si está vigente)',
      type: 'date',
      value: partner?.agreement_ends_on ?? '',
    },
  ];
}

function agreementBody(values: Record<string, string>): Record<string, unknown> {
  return { ...values, agreement_ends_on: orNull(values['agreement_ends_on']) };
}

/** Se busca el tercero y se escoge de la lista; sus datos no se copian. */
function NewPartnerForm({ onDone }: { readonly onDone: () => void }): JSX.Element {
  const api = useApiClient();
  const [search, setSearch] = useState('');
  const parties = useParties({ q: search, role: '', status: 'active' }, null).data?.data ?? [];
  const companies = parties.filter(({ kind }) => kind === 'organization');
  return (
    <div className="flex flex-col gap-4">
      <FormField
        id="buscar-entidad"
        label="Buscar la entidad"
        type="search"
        required={false}
        hint="Si no aparece, regístrela primero en Terceros."
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <HrForm
        fields={[
          {
            key: 'party_id',
            label: 'Entidad',
            options: companies.map(({ id, name }) => ({ value: id, label: name })),
          },
          ...agreementFields(),
        ]}
        attachment={{ ...AGREEMENT_FILE, label: 'PDF del convenio (si está vigente)' }}
        schema={createTrainingPartnerSchema}
        prepare={agreementBody}
        run={(body, csrfToken, idempotencyKey) =>
          api.post(PARTNERS, { body, csrfToken, idempotencyKey, schema: hrCreatedResponseSchema })
        }
        label="Agregar entidad"
        onDone={onDone}
      />
    </div>
  );
}

/** El PDF que ya tenía se conserva si no se adjunta otro. */
function keeping(kept: string | null): z.ZodType<UpdateTrainingPartner> {
  return z.preprocess(
    (body) =>
      typeof body === 'object' && body !== null && 'agreement_file_id' in body
        ? { ...body, agreement_file_id: body.agreement_file_id ?? kept }
        : body,
    updateTrainingPartnerSchema,
  );
}

function EditAgreement({ partner }: { readonly partner: TrainingPartner }): JSX.Element {
  const api = useApiClient();
  const kept = partner.agreement_file_id;
  return (
    <HrDialogForm
      allowed
      variant="outline"
      label="Actualizar convenio"
      ariaLabel={`Actualizar convenio de ${partner.party.name}`}
      title={`Actualizar convenio de ${partner.party.name}`}
      description="Un convenio vigente lleva su PDF y su fecha final."
      fields={agreementFields(partner)}
      attachment={{
        ...AGREEMENT_FILE,
        label: kept === null ? 'PDF del convenio (si está vigente)' : 'Cambiar el PDF (opcional)',
      }}
      schema={keeping(kept)}
      prepare={agreementBody}
      run={(body, csrfToken) =>
        api.patch(`${PARTNERS}/${partner.id}`, {
          body,
          csrfToken,
          version: partner.version,
        })
      }
      submitLabel="Guardar"
    />
  );
}

const STATUS_TONE = { talking: 'info', in_force: 'success', expired: 'warning' } as const;

function partnerRow(partner: TrainingPartner): HrRow {
  const { agreement_ends_on: ends, party } = partner;
  return {
    title: party.name,
    detail: ends === null ? 'Sin convenio' : `Convenio hasta el ${formatDate(ends)}`,
    status: (
      <Badge tone={STATUS_TONE[partner.status]}>{TRAINING_PARTNER_STATUS[partner.status]}</Badge>
    ),
    mark: String(partner.version),
    content: (
      <RowActions>
        {partner.agreement_file_id === null ? null : (
          <SupportButton
            path={`${PARTNERS}/${partner.id}/agreement`}
            label="Abrir convenio"
            context={party.name}
          />
        )}
        <EditAgreement partner={partner} />
      </RowActions>
    ),
  };
}

export function AdminPartners(): JSX.Element {
  const query = useHrQuery(PARTNERS, trainingPartnerListResponseSchema);
  return (
    <HrBlock
      id="entidades"
      title="Entidades"
      action={
        <NewRecord
          allowed
          label="Agregar entidad"
          title="Agregar una entidad"
          description="Escoja un tercero ya registrado y diga cómo va el convenio."
        >
          {(close) => <NewPartnerForm onDone={close} />}
        </NewRecord>
      }
    >
      <HrNote>
        Sin convenio vigente, un curso no puede decir «en convenio». ARZA ONE no le envía datos de
        nadie a la entidad.
      </HrNote>
      <QueryState query={query} loadingLabel="Cargando las entidades">
        {({ data }) => (
          <HrRows
            label="Entidades"
            items={data}
            empty="Aún no hay entidades."
            keyOf={(partner) => partner.id}
            rowOf={partnerRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
