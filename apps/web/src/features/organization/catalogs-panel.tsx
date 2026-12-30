'use client';

import {
  type CatalogDetailResponse,
  type CatalogItem,
  type CatalogListResponse,
} from '@arza/contracts';
import { EmptyState, FactList, FormField, SelectField, plainText } from '@arza/ui';
import { ListChecks } from 'lucide-react';
import { useState, type JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { CatalogItemForm, isEntityCatalog } from './catalog-item-form';
import { useCatalog, useCatalogs } from './queries';
import { ActiveBadge, RecordDialog } from './record-dialog';

/** NIT, régimen o departamento y nota de la entidad, si la fuente los trae. */
function detailsOf(item: CatalogItem): string | null {
  if (item.details === null) return null;
  const { nit, official_code: code, regime, note } = item.details;
  return [nit && `NIT ${nit}`, code && `Código ${code}`, regime, note].filter(Boolean).join(' · ');
}

function itemRow(item: CatalogItem, catalogKey: string, canManage: boolean): HrRow {
  return {
    code: item.code,
    title: item.label,
    detail: detailsOf(item),
    status: <ActiveBadge active={item.is_active} />,
    mark: String(item.version),
    content: (
      <>
        <FactList facts={[{ label: 'Orden', value: String(item.sort_order) }]} />
        <RowActions>
          {canManage ? (
            <RecordDialog
              triggerLabel="Editar"
              triggerAriaLabel={`Editar ${item.label}`}
              variant="outline"
              title={`Editar ${item.label}`}
              description="Los cambios quedan en la auditoría."
            >
              {(close) => (
                <CatalogItemForm
                  catalogKey={catalogKey}
                  item={item}
                  hasDetails={isEntityCatalog(catalogKey)}
                  onSaved={close}
                />
              )}
            </RecordDialog>
          ) : null}
        </RowActions>
      </>
    ),
  };
}

/** Desde cuántas opciones aparece el buscador, igual que en los formularios. */
const SEARCH_FROM = 12;

function matches(item: CatalogItem, search: string): boolean {
  const text = [item.code, item.label, item.details?.nit, item.details?.regime].join(' ');
  return plainText(text).includes(plainText(search.trim()));
}

function ItemTable(props: {
  readonly catalog: CatalogDetailResponse;
  readonly canManage: boolean;
}): JSX.Element {
  const { catalog, canManage } = props;
  const [search, setSearch] = useState('');
  const found = catalog.items.filter((item) => matches(item, search));
  return (
    <>
      {catalog.items.length < SEARCH_FROM ? null : (
        <div className="max-w-md">
          <FormField
            id="buscar-opcion"
            type="search"
            label="Buscar en la lista"
            required={false}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
          <p role="status" className="mt-1 text-sm text-muted-foreground">
            {found.length} de {catalog.items.length} opciones
          </p>
        </div>
      )}
      <HrRows
        label={`Opciones de ${catalog.name}`}
        items={found}
        empty="Ninguna opción coincide."
        keyOf={(item) => item.id}
        rowOf={(item) => itemRow(item, catalog.key, canManage)}
      />
    </>
  );
}

function CatalogItems(props: {
  readonly catalog: CatalogDetailResponse;
  readonly canManage: boolean;
}) {
  const { catalog, canManage } = props;
  return (
    <HrBlock
      id="catalogo-opciones"
      title={catalog.name}
      action={
        canManage ? (
          <RecordDialog
            triggerLabel="Agregar una opción"
            title={`Agregar una opción a ${catalog.name}`}
            description="El código no se repite dentro del catálogo."
          >
            {(close) => (
              <CatalogItemForm
                catalogKey={catalog.key}
                item={null}
                hasDetails={isEntityCatalog(catalog.key)}
                onSaved={close}
              />
            )}
          </RecordDialog>
        ) : null
      }
    >
      <HrNote>{catalog.description}</HrNote>
      {catalog.source === null || catalog.source_date === null ? null : (
        <HrNote>
          Fuente: {catalog.source}, con corte al {formatDate(catalog.source_date)}.
        </HrNote>
      )}
      <ItemTable key={catalog.key} catalog={catalog} canManage={canManage} />
    </HrBlock>
  );
}

function SelectedCatalog({ catalogKey }: { readonly catalogKey: string }): JSX.Element {
  const catalog = useCatalog(catalogKey);
  const canManage = usePermissions().can('core.catalog.manage');
  return (
    <QueryState query={catalog} loadingLabel="Cargando las opciones">
      {(data) => <CatalogItems catalog={data} canManage={canManage} />}
    </QueryState>
  );
}

function CatalogPicker({ catalogs }: { readonly catalogs: CatalogListResponse['data'] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const first = catalogs[0];
  if (first === undefined) {
    return (
      <EmptyState
        icon={<ListChecks />}
        title="No hay catálogos"
        description="Los catálogos llegan con cada módulo de la plataforma."
      />
    );
  }
  const current = chosen ?? first.key;
  const options = catalogs.map((c) => ({
    value: c.key,
    label: `${c.name} (${String(c.item_count)})`,
  }));
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-md">
        <SelectField
          id="catalogo"
          label="Catálogo"
          required={false}
          options={options}
          value={current}
          onChange={(event) => {
            setChosen(event.target.value);
          }}
        />
      </div>
      <SelectedCatalog catalogKey={current} />
    </div>
  );
}

/** Catálogos administrables: listas que usan los formularios (ficha 17.1). */
export function CatalogsPanel(): JSX.Element {
  const catalogs = useCatalogs();
  return (
    <QueryState query={catalogs} loadingLabel="Cargando los catálogos">
      {(data) => <CatalogPicker catalogs={data.data} />}
    </QueryState>
  );
}
