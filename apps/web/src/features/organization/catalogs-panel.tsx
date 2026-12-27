'use client';

import {
  type CatalogDetailResponse,
  type CatalogItem,
  type CatalogListResponse,
} from '@arza/contracts';
import {
  EmptyState,
  FormField,
  SelectField,
  SimpleTable,
  TableCell,
  TableRow,
  plainText,
} from '@arza/ui';
import { ListChecks } from 'lucide-react';
import { useState, type JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { usePermissions } from '../session/permissions';
import { CatalogItemForm, isEntityCatalog } from './catalog-item-form';
import { useCatalog, useCatalogs } from './queries';
import { ActiveBadge, RecordDialog } from './record-dialog';

/** NIT, régimen o departamento y nota de la entidad, si la fuente los trae. */
function ItemDetails({ item }: { readonly item: CatalogItem }): JSX.Element | null {
  if (item.details === null) return null;
  const { nit, official_code: code, regime, note } = item.details;
  const parts = [nit && `NIT ${nit}`, code && `Código ${code}`, regime, note].filter(Boolean);
  return <p className="text-sm text-muted-foreground">{parts.join(' · ')}</p>;
}

function ItemRow(props: {
  readonly catalogKey: string;
  readonly item: CatalogItem;
  readonly hasDetails: boolean;
  readonly canManage: boolean;
}): JSX.Element {
  const { item } = props;
  return (
    <TableRow>
      <TableCell className="font-medium">{item.code}</TableCell>
      <TableCell>
        {item.label}
        <ItemDetails item={item} />
      </TableCell>
      <TableCell className="text-right">{item.sort_order}</TableCell>
      <TableCell>
        <ActiveBadge active={item.is_active} />
      </TableCell>
      <TableCell>
        {props.canManage ? (
          <RecordDialog
            triggerLabel="Editar"
            triggerAriaLabel={`Editar ${item.label}`}
            variant="outline"
            title={`Editar ${item.label}`}
            description="Los cambios quedan en la auditoría."
          >
            {(close) => <CatalogItemForm {...props} onSaved={close} />}
          </RecordDialog>
        ) : null}
      </TableCell>
    </TableRow>
  );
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
      <SimpleTable headers={['Código', 'Texto', 'Orden', 'Estado', '']}>
        {found.map((item) => (
          <ItemRow
            key={item.id}
            catalogKey={catalog.key}
            item={item}
            hasDetails={isEntityCatalog(catalog.key)}
            canManage={canManage}
          />
        ))}
      </SimpleTable>
    </>
  );
}

function CatalogItems(props: {
  readonly catalog: CatalogDetailResponse;
  readonly canManage: boolean;
}) {
  const { catalog, canManage } = props;
  return (
    <section aria-labelledby="catalogo-titulo" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 id="catalogo-titulo" className="text-lg font-semibold">
            {catalog.name}
          </h2>
          <p className="text-sm text-muted-foreground">{catalog.description}</p>
          {catalog.source === null || catalog.source_date === null ? null : (
            <p className="text-sm text-muted-foreground">
              Fuente: {catalog.source}, con corte al {formatDate(catalog.source_date)}.
            </p>
          )}
        </div>
        {canManage ? (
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
        ) : null}
      </div>
      <ItemTable key={catalog.key} catalog={catalog} canManage={canManage} />
    </section>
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
