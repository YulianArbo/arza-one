'use client';

import {
  EDITABLE_ROADMAP_STATUSES,
  ROADMAP_STATUSES,
  ideaListResponseSchema,
  innCreatedResponseSchema,
  releaseRoadmapItemSchema,
  roadmapListResponseSchema,
  saveRoadmapItemSchema,
  type RoadmapItem,
} from '@arza/contracts';
import { Badge, FactList, PageHeader, type Fact } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { factLink } from '../crm/crm-facts';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm, optionsOf, orNull } from '../hr/hr-dialog';
import type { HrField } from '../hr/hr-form';
import { usePermissions } from '../session/permissions';
import {
  INN_REFRESH,
  bogotaToday,
  useInnPeople,
  useInnQuery,
  type Option,
} from './innovation-queries';

// Hoja de ruta de productos propios (B40, ficha 17.16; FT-INN-004). Al liberar una versión, la
// plataforma propone su registro ante la Dirección Nacional de Derecho de Autor y le da la tarea de
// radicarlo al responsable del hito (decisión 7).

const STATUS_TONE = {
  planned: 'neutral',
  in_progress: 'info',
  released: 'success',
  cancelled: 'warning',
} as const;

/** Ideas aprobadas, en desarrollo o implementadas: las que pueden originar un hito. */
function useApprovedIdeas(enabled: boolean): Option[] {
  const query = useInnQuery('/v1/innovation/ideas', ideaListResponseSchema, enabled);
  return (query.data?.data ?? [])
    .filter((idea) => ['approved', 'in_development', 'implemented'].includes(idea.stage))
    .map((idea) => ({ value: idea.id, label: `${idea.code} · ${idea.title}` }));
}

function itemFields(
  lists: { readonly people: Option[]; readonly ideas: Option[]; readonly products: string[] },
  item?: RoadmapItem,
): HrField[] {
  const known = lists.products.length === 0 ? '' : ` (ya escritos: ${lists.products.join(', ')})`;
  return [
    { key: 'product', label: `Producto${known}`, value: item?.product ?? '' },
    { key: 'title', label: 'Hito o funcionalidad', value: item?.title ?? '' },
    { key: 'description', label: 'Descripción (opcional)', value: item?.description ?? '' },
    { key: 'quarter', label: 'Trimestre, como 2027-T1', value: item?.quarter ?? '' },
    {
      key: 'status',
      label: 'Estado',
      options: optionsOf(EDITABLE_ROADMAP_STATUSES),
      value: item?.status ?? 'planned',
    },
    { key: 'owner_id', label: 'Responsable', options: lists.people, value: item?.owner.id ?? '' },
    {
      key: 'idea_id',
      label: 'Idea aprobada de la que nace (opcional)',
      options: lists.ideas,
      value: item?.idea?.id ?? '',
    },
  ];
}

function itemBody(values: Record<string, string>) {
  return {
    ...values,
    description: orNull(values['description']),
    idea_id: orNull(values['idea_id']),
  };
}

function ItemForm(props: { readonly item?: RoadmapItem; readonly products: string[] }) {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const allowed = canAll('inn.roadmap.manage') && props.item?.status !== 'released';
  const people = useInnPeople(allowed);
  const ideas = useApprovedIdeas(allowed);
  const item = props.item;
  return (
    <HrDialogForm
      allowed={allowed}
      variant={item === undefined ? 'primary' : 'outline'}
      label={item === undefined ? 'Agregar hito' : 'Actualizar'}
      title={
        item === undefined ? 'Agregar un hito a la hoja de ruta' : `Actualizar «${item.title}»`
      }
      description="El producto es un texto libre: escríbalo igual que en los demás hitos."
      fields={itemFields({ people, ideas, products: props.products }, item)}
      schema={saveRoadmapItemSchema}
      prepare={itemBody}
      run={(body, csrfToken) =>
        item === undefined
          ? api.post('/v1/innovation/roadmap', {
              body,
              csrfToken,
              schema: innCreatedResponseSchema,
            })
          : api.patch(`/v1/innovation/roadmap/${item.id}`, {
              body,
              csrfToken,
              version: item.version,
            })
      }
      submitLabel={item === undefined ? 'Agregar' : 'Guardar'}
      refresh={INN_REFRESH}
    />
  );
}

function ReleaseForm({ item }: { readonly item: RoadmapItem }): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const open = item.status === 'planned' || item.status === 'in_progress';
  return (
    <HrDialogForm
      allowed={canAll('inn.roadmap.manage') && open}
      label="Liberar versión"
      title={`Liberar una versión de ${item.product}`}
      description="La plataforma propondrá el registro del software ante la Dirección Nacional de Derecho de Autor y le dará la tarea de radicarlo al responsable del hito."
      fields={[
        { key: 'version_label', label: 'Versión liberada, como 1.2.0' },
        { key: 'released_on', label: 'Fecha de la liberación', type: 'date', value: bogotaToday() },
      ]}
      schema={releaseRoadmapItemSchema}
      run={(body, csrfToken) =>
        api.post(`/v1/innovation/roadmap/${item.id}/release`, {
          body,
          csrfToken,
          version: item.version,
        })
      }
      submitLabel="Liberar"
      refresh={INN_REFRESH}
    />
  );
}

function itemFacts(item: RoadmapItem): Fact[] {
  const facts: Fact[] = [];
  if (item.description !== null) facts.push({ label: 'Descripción', value: item.description });
  if (item.idea !== null) facts.push({ label: 'Nace de', value: item.idea.code });
  if (item.released_on !== null) {
    facts.push({
      label: 'Versión liberada',
      value: `${item.version_label ?? ''} el ${formatDate(item.released_on)}`,
    });
  }
  if (item.ip_asset !== null) {
    const { id, code } = item.ip_asset;
    facts.push({
      label: 'Derecho de Autor',
      value: factLink(`/app/innovacion/propiedad-intelectual/${id}`, `Registro propuesto ${code}`),
    });
  }
  return facts;
}

function itemRow(item: RoadmapItem, products: string[]): HrRow {
  return {
    code: item.quarter,
    title: `${item.product} · ${item.title}`,
    detail: `Responsable: ${item.owner.name}`,
    status: <Badge tone={STATUS_TONE[item.status]}>{ROADMAP_STATUSES[item.status]}</Badge>,
    mark: String(item.version),
    content: (
      <>
        <FactList facts={itemFacts(item)} />
        <RowActions>
          <ReleaseForm item={item} />
          <ItemForm item={item} products={products} />
        </RowActions>
      </>
    ),
  };
}

export function InnovationRoadmap(): JSX.Element {
  const query = useInnQuery('/v1/innovation/roadmap', roadmapListResponseSchema);
  const products = query.data?.products ?? [];
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Hoja de ruta de productos propios"
        description="Hitos por trimestre y producto. Cada versión liberada propone su registro ante Derecho de Autor."
      />
      <div>
        <ItemForm products={products} />
      </div>
      <HrBlock id="hoja-de-ruta" title="Hitos por trimestre">
        <QueryState query={query} loadingLabel="Cargando la hoja de ruta">
          {({ data }) => (
            <HrRows
              label="Hitos por trimestre"
              items={data}
              empty="Aún no hay hitos en la hoja de ruta."
              keyOf={(item) => item.id}
              rowOf={(item) => itemRow(item, products)}
            />
          )}
        </QueryState>
      </HrBlock>
    </div>
  );
}
