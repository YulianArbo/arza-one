'use client';

import type { MunicipalityListResponse, NeighborhoodListResponse } from '@arza/contracts';
import { FormField, SearchSelectField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useMunicipalities, useNeighborhoods } from './queries';

// Dónde queda una dirección: departamento, municipio, localidad o comuna, barrio y vereda. Los
// municipios son los del DANE; los barrios se eligen donde la alcaldía publica su lista y se
// escriben en los demás. Una vereda no es un barrio: una dirección lleva uno de los dos.

export interface LocationValues {
  /** Texto: solo se escribe fuera de Colombia; con municipio, la llena la API. */
  readonly city: string;
  readonly municipalityCode: string;
  readonly zone: string;
  readonly neighborhood: string;
  readonly ruralArea: string;
}

export const EMPTY_LOCATION: LocationValues = {
  city: '',
  municipalityCode: '',
  zone: '',
  neighborhood: '',
  ruralArea: '',
};

const ABROAD = 'EXT';

interface Props {
  readonly idPrefix: string;
  readonly values: LocationValues;
  readonly onChange: (values: LocationValues) => void;
  readonly required?: boolean;
}

type Departments = MunicipalityListResponse['departments'];
type Neighborhoods = NonNullable<NeighborhoodListResponse['data']>;

const asOption = (text: string) => ({ value: text, label: text });

/** Barrios de la zona elegida, más los que la fuente publica sin zona. */
function neighborhoodOptions(list: Neighborhoods, zone: string) {
  const zones = list.zones.filter(({ name }) => zone === '' || name === zone || name === '');
  return [...new Set(zones.flatMap((item) => item.neighborhoods))].map(asOption);
}

/** La única zona que tiene ese barrio, para no pedirla dos veces. */
function zoneOf(list: Neighborhoods, neighborhood: string): string {
  const found = list.zones.filter((zone) => zone.neighborhoods.includes(neighborhood));
  return found.length === 1 ? (found[0]?.name ?? '') : '';
}

function ListedPlace(props: Props & { readonly list: Neighborhoods }): JSX.Element {
  const { idPrefix, values, onChange, list } = props;
  return (
    <>
      <SearchSelectField
        id={`${idPrefix}-zona`}
        label={list.division}
        required={false}
        options={list.zones.filter(({ name }) => name !== '').map(({ name }) => asOption(name))}
        value={values.zone}
        onValueChange={(zone) => {
          onChange({ ...values, zone, neighborhood: '' });
        }}
      />
      <SearchSelectField
        id={`${idPrefix}-barrio`}
        label="Barrio"
        required={false}
        allowText
        hint="Elíjalo de la lista; si no aparece, escríbalo."
        options={neighborhoodOptions(list, values.zone)}
        value={values.neighborhood}
        onValueChange={(neighborhood) => {
          const zone = values.zone === '' ? zoneOf(list, neighborhood) : values.zone;
          onChange({ ...values, neighborhood, zone, ruralArea: '' });
        }}
      />
    </>
  );
}

function Place(props: Props): JSX.Element | null {
  const { idPrefix, values, onChange } = props;
  const neighborhoods = useNeighborhoods(values.municipalityCode);
  const list = neighborhoods.data?.data ?? null;
  if (values.municipalityCode === '') return null;
  return (
    <>
      {list === null ? (
        <FormField
          id={`${idPrefix}-barrio`}
          label="Barrio"
          required={false}
          maxLength={120}
          // Mientras no se sepa si el municipio tiene lista: escribir antes perdería el cursor.
          disabled={neighborhoods.isPending}
          value={values.neighborhood}
          onChange={(event) => {
            onChange({ ...values, neighborhood: event.target.value, ruralArea: '' });
          }}
        />
      ) : (
        <ListedPlace {...props} list={list} />
      )}
      <FormField
        id={`${idPrefix}-vereda`}
        label="Vereda"
        required={false}
        maxLength={120}
        hint="Solo si la dirección es rural. Reemplaza al barrio."
        value={values.ruralArea}
        onChange={(event) => {
          onChange({ ...values, ruralArea: event.target.value, neighborhood: '', zone: '' });
        }}
      />
    </>
  );
}

/** El departamento sale del municipio guardado, o de lo que se elija mientras tanto. */
function useDepartment(props: Props, departments: Departments) {
  const [chosen, setChosen] = useState('');
  const { values, onChange } = props;
  const code = values.municipalityCode.slice(0, 2) || chosen;
  const municipalities = departments.find((item) => item.code === code)?.municipalities ?? [];
  const choose = (next: string): void => {
    setChosen(next);
    const inside = departments.find((item) => item.code === next)?.municipalities ?? [];
    const only = inside.length === 1 ? (inside[0]?.code ?? '') : '';
    onChange({ ...EMPTY_LOCATION, municipalityCode: only });
  };
  return { code, municipalities, choose };
}

function Municipality(
  props: Props & { readonly department: ReturnType<typeof useDepartment> },
): JSX.Element {
  const { idPrefix, values, onChange, department } = props;
  if (department.code === ABROAD) {
    return (
      <FormField
        id={`${idPrefix}-ciudad`}
        label="Ciudad y país"
        required={props.required ?? false}
        maxLength={120}
        value={values.city}
        onChange={(event) => {
          onChange({ ...EMPTY_LOCATION, city: event.target.value });
        }}
      />
    );
  }
  return (
    <SearchSelectField
      id={`${idPrefix}-municipio`}
      label="Municipio"
      required={props.required ?? false}
      disabled={department.code === ''}
      options={department.municipalities.map(({ code, name }) => ({ value: code, label: name }))}
      value={values.municipalityCode}
      onValueChange={(municipalityCode) => {
        onChange({ ...EMPTY_LOCATION, municipalityCode });
      }}
    />
  );
}

export function LocationFields(props: Props): JSX.Element {
  const departments = useMunicipalities().data?.departments ?? [];
  const department = useDepartment(props, departments);
  const { city, municipalityCode } = props.values;
  const written = city !== '' && municipalityCode === '' && department.code === '';
  return (
    <>
      <SearchSelectField
        id={`${props.idPrefix}-departamento`}
        label="Departamento"
        required={props.required ?? false}
        hint={written ? `Ciudad registrada: ${city}. Elija el municipio de la lista.` : undefined}
        options={[
          ...departments.map(({ code, name }) => ({ value: code, label: name })),
          { value: ABROAD, label: 'Fuera de Colombia' },
        ]}
        value={department.code}
        onValueChange={department.choose}
      />
      <Municipality {...props} department={department} />
      <Place {...props} />
    </>
  );
}
