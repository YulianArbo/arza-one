'use client';

import {
  VOLUNTARY_PLAN_TYPES,
  VOLUNTARY_PLANS_CATALOG,
  voluntaryPlanSchema,
  type CatalogItem,
  type SocialSecurityRecord,
} from '@arza/contracts';
import { FactList } from '@arza/ui';
import type { JSX } from 'react';

import { NewRecord } from '../finance/ledger-ui';
import { sourceHint, useCatalog } from '../organization/queries';
import { HrBlock, HrNote, RowActions } from './hr-block';
import { HrActionButton, optionsOf } from './hr-dialog';
import { HrForm, type HrField } from './hr-form';
import { emptyToNull, useSaveSection, type SectionContext } from './record-section';

// Medicina prepagada, plan complementario o póliza de salud (B52): la persona decide si lo informa.

type Plan = SocialSecurityRecord['voluntary_plan'];

/** Opciones activas y, si la ficha ya la tenía, la entidad que se desactivó después. */
export function entityOptions(
  items: readonly CatalogItem[],
  current: string | null,
): { value: string; label: string }[] {
  return items
    .filter((item) => item.is_active || item.code === current)
    .map(({ code, label, details }) => ({
      value: code,
      label: details?.regime === undefined ? label : `${label} · ${details.regime}`,
    }));
}

const OTHER = 'otra';

function planFields(
  plan: Plan,
  items: readonly CatalogItem[],
  hint: string | undefined,
): readonly HrField[] {
  const entity = plan === null ? '' : (plan.entity ?? OTHER);
  return [
    {
      key: 'type',
      label: 'Tipo',
      options: optionsOf(VOLUNTARY_PLAN_TYPES),
      value: plan?.type ?? '',
    },
    {
      key: 'entity',
      label: 'Entidad',
      hint: hint === undefined ? undefined : `${hint} Si no aparece, elija «Otra» al comienzo.`,
      options: [{ value: OTHER, label: 'Otra' }, ...entityOptions(items, plan?.entity ?? null)],
      value: entity,
    },
    {
      key: 'other_entity',
      label: 'Otra, ¿cuál? (si no está en la lista)',
      required: false,
      value: plan?.other_entity ?? '',
    },
    {
      key: 'number',
      label: 'Número de contrato o póliza',
      required: false,
      value: plan?.number ?? '',
    },
  ];
}

function PlanFacts(props: {
  readonly plan: Plan;
  readonly items: readonly CatalogItem[];
}): JSX.Element {
  const { plan, items } = props;
  if (plan === null) return <p>No informado.</p>;
  const entity = items.find(({ code }) => code === plan.entity)?.label ?? plan.entity;
  return (
    <FactList
      marks
      facts={[
        { label: 'Tipo', value: VOLUNTARY_PLAN_TYPES[plan.type] },
        { label: 'Entidad', value: entity ?? plan.other_entity },
        { label: 'Contrato o póliza', value: plan.number },
      ]}
    />
  );
}

type Store = (plan: Plan, csrfToken: string) => Promise<unknown>;

function EditPlan(props: {
  readonly editable: boolean;
  readonly plan: Plan;
  readonly fields: readonly HrField[];
  readonly store: Store;
}): JSX.Element {
  return (
    <NewRecord
      allowed={props.editable}
      variant="outline"
      label={props.plan === null ? 'Registrar plan' : 'Editar plan'}
      title="Plan voluntario de salud"
      description="Medicina prepagada, plan complementario o póliza de salud."
    >
      {(close) => (
        <HrForm
          fields={props.fields}
          schema={voluntaryPlanSchema}
          prepare={(values) => ({
            ...emptyToNull(values, ['other_entity', 'number']),
            entity: values['entity'] === OTHER ? null : values['entity'],
          })}
          run={props.store}
          label="Guardar plan"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

export function VoluntaryPlan(props: {
  readonly context: SectionContext;
  readonly version: number;
  readonly data: SocialSecurityRecord;
}): JSX.Element {
  const { context, version, data } = props;
  const plan = data.voluntary_plan;
  const save = useSaveSection(context.employeeId);
  const catalog = useCatalog(VOLUNTARY_PLANS_CATALOG).data;
  const items = catalog?.items ?? [];
  const fields = planFields(plan, items, sourceHint(catalog));
  const store: Store = (voluntary, csrfToken) => {
    const next = { ...data, voluntary_plan: voluntary };
    return save({ section: 'social_security', data: next }, version, csrfToken);
  };
  return (
    <HrBlock card id="plan-voluntario" title="Plan voluntario de salud (voluntario)">
      <HrNote>La persona decide si lo informa. No reemplaza la afiliación a la EPS.</HrNote>
      <PlanFacts plan={plan} items={items} />
      <RowActions>
        <EditPlan editable={context.editable} plan={plan} fields={fields} store={store} />
        {context.editable && plan !== null ? (
          <HrActionButton
            label="Quitar plan"
            pendingLabel="Quitando…"
            confirm={{
              title: `Quitar el plan voluntario de salud: ${VOLUNTARY_PLAN_TYPES[plan.type]}`,
              description:
                'La ficha queda sin plan voluntario. No cambia la afiliación a la EPS ni el contrato de la persona con la entidad.',
              confirmLabel: 'Sí, quitar',
            }}
            run={(csrfToken) => store(null, csrfToken)}
          />
        ) : null}
      </RowActions>
    </HrBlock>
  );
}
