'use client';

import {
  catalogItemSchema,
  createdResponseSchema,
  SOCIAL_SECURITY,
  VOLUNTARY_PLANS_CATALOG,
  type CatalogItem,
} from '@arza/contracts';
import { DialogFooter, FormField } from '@arza/ui';
import { useState, type JSX, type SubmitEvent } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { useAdminAction } from '../administration/admin-action';
import { CORE_KEYS } from './queries';
import { CheckboxField } from './record-dialog';

// Agregar o editar una opción de un catálogo (ficha 17.1). Las listas de entidades, como bancos y
// EPS, piden además el NIT, el código oficial y el régimen.

const ENTITY_CATALOGS: ReadonlySet<string> = new Set([
  'banks',
  VOLUNTARY_PLANS_CATALOG,
  ...Object.values(SOCIAL_SECURITY).map(({ catalog }) => catalog),
]);

/** La lista nombra entidades, tenga o no la carga oficial. */
export function isEntityCatalog(key: string): boolean {
  return ENTITY_CATALOGS.has(key);
}

interface ItemValues {
  readonly code: string;
  readonly label: string;
  readonly sortOrder: string;
  readonly isActive: boolean;
  readonly nit: string;
  readonly officialCode: string;
  readonly regime: string;
}

/** Los datos de la entidad que se envían; las listas propias no los llevan. */
function detailsOf(item: CatalogItem | null, values: ItemValues) {
  const note = item?.details?.note;
  return {
    nit: values.nit.trim(),
    official_code: values.officialCode.trim(),
    regime: values.regime.trim(),
    ...(note === undefined ? {} : { note }),
  };
}

interface ItemTarget {
  readonly catalogKey: string;
  readonly item: CatalogItem | null;
  /** La lista nombra entidades (bancos, EPS…): cada opción lleva NIT, código y régimen. */
  readonly hasDetails: boolean;
}

function useSaveItem({ catalogKey, item, hasDetails }: ItemTarget, onSaved: () => void) {
  const api = useApiClient();
  const path = `/v1/catalogs/${catalogKey}/items`;
  return useAdminAction<ItemValues, unknown>({
    run: (v, csrfToken) => {
      const fields = {
        label: v.label.trim(),
        sort_order: Number(v.sortOrder) || 0,
        ...(hasDetails ? { details: detailsOf(item, v) } : {}),
      };
      if (item === null) {
        const body = { ...fields, code: v.code.trim().toUpperCase() };
        return api.post(path, { body, schema: createdResponseSchema, csrfToken });
      }
      const body = { ...fields, is_active: v.isActive };
      const options = { body, version: item.version, schema: catalogItemSchema, csrfToken };
      return api.patch(`${path}/${item.id}`, options);
    },
    invalidate: [CORE_KEYS.catalog(catalogKey), CORE_KEYS.catalogs],
    onSuccess: onSaved,
  });
}

interface FieldsProps {
  readonly values: ItemValues;
  readonly onChange: (values: ItemValues) => void;
}

function EntityFields({ values, onChange }: FieldsProps): JSX.Element {
  const change = (key: keyof ItemValues) => (event: { target: { value: string } }) => {
    onChange({ ...values, [key]: event.target.value });
  };
  return (
    <>
      <FormField
        id="opcion-nit"
        label="NIT"
        required={false}
        hint="Sin puntos, por ejemplo 900123456-7."
        value={values.nit}
        onChange={change('nit')}
      />
      <FormField
        id="opcion-codigo-oficial"
        label="Código oficial"
        required={false}
        help="El que le da la entidad que la vigila."
        value={values.officialCode}
        onChange={change('officialCode')}
      />
      <FormField
        id="opcion-regimen"
        label="Régimen o departamento"
        required={false}
        value={values.regime}
        onChange={change('regime')}
      />
    </>
  );
}

function ItemFields(props: {
  readonly values: ItemValues;
  readonly onChange: (values: ItemValues) => void;
  readonly editing: boolean;
}): JSX.Element {
  const { values } = props;
  const change = (key: keyof ItemValues) => (event: { target: { value: string } }) => {
    props.onChange({ ...values, [key]: event.target.value });
  };
  return (
    <>
      <FormField
        id="opcion-codigo"
        label="Código"
        hint="Corto y en mayúsculas, por ejemplo CC. No se cambia después."
        disabled={props.editing}
        value={values.code}
        onChange={change('code')}
      />
      <FormField
        id="opcion-texto"
        label="Texto que se muestra"
        value={values.label}
        onChange={change('label')}
      />
      <FormField
        id="opcion-orden"
        label="Orden"
        help="Posición en la lista: el número menor aparece primero."
        type="number"
        min={0}
        hint="Las opciones se muestran de menor a mayor."
        value={values.sortOrder}
        onChange={change('sortOrder')}
      />
    </>
  );
}

function valuesOf(item: CatalogItem | null): ItemValues {
  return {
    code: item?.code ?? '',
    label: item?.label ?? '',
    sortOrder: String(item?.sort_order ?? 0),
    isActive: item?.is_active ?? true,
    nit: item?.details?.nit ?? '',
    officialCode: item?.details?.official_code ?? '',
    regime: item?.details?.regime ?? '',
  };
}

export function CatalogItemForm(props: ItemTarget & { readonly onSaved: () => void }): JSX.Element {
  const { item } = props;
  const [values, setValues] = useState<ItemValues>(valuesOf(item));
  const save = useSaveItem(props, props.onSaved);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    save.execute(values);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {save.error === null ? null : <FormError error={save.error} />}
      <ItemFields values={values} onChange={setValues} editing={item !== null} />
      {props.hasDetails ? <EntityFields values={values} onChange={setValues} /> : null}
      {item === null ? null : (
        <CheckboxField
          id="opcion-activa"
          label="Activa"
          hint="Una opción inactiva deja de ofrecerse en los formularios, pero los registros la conservan."
          checked={values.isActive}
          onChange={(isActive) => {
            setValues({ ...values, isActive });
          }}
        />
      )}
      <DialogFooter>
        <SubmitButton label="Guardar" pendingLabel="Guardando…" pending={save.pending} />
      </DialogFooter>
      {save.dialog}
    </form>
  );
}
