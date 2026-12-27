'use client';

import {
  TAX_GROUPS,
  TAX_UNITS,
  type TaxGroup,
  type TaxParameterSummary,
  type TaxParameterVersion,
  type TaxUnit,
} from '@arza/contracts';
import { DialogFooter, SelectField, TextareaField } from '@arza/ui';
import { useState, type JSX, type SubmitEvent } from 'react';

import { FormSummary } from '../../components/form-summary';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { bogotaToday } from '../crm/labels';
import { TextFields, type TextFieldSpec } from '../crm/text-fields';
import { CheckboxField } from '../organization/record-dialog';
import { useTaxAction } from './tax-parameter-data';
import {
  createBody,
  kindOf,
  NEW_PARAMETER,
  problemsOf,
  valueBody,
  type TaxValues,
} from './tax-parameter-values';

// Cargar un valor de un parámetro existente o nuevo, y corregir uno que aún no se autoriza. El
// valor queda por autorizar: lo decide otra persona de Finanzas.

type Change = (patch: Partial<TaxValues>) => void;

interface FieldsProps {
  readonly values: TaxValues;
  readonly problems: Readonly<Record<string, string>>;
  readonly change: Change;
}

const SUMMARY_FIELDS = [
  { field: 'key', id: 'parametro-clave', label: 'Clave' },
  { field: 'label', id: 'parametro-nombre', label: 'Nombre' },
  { field: 'unit', id: 'parametro-unidad', label: 'Unidad' },
  { field: 'rate', id: 'parametro-valor', label: 'Valor' },
  { field: 'valid_from', id: 'parametro-desde', label: 'Rige desde' },
  { field: 'legal_basis', id: 'parametro-fundamento', label: 'Fundamento legal' },
];

function optionsOf<K extends string>(labels: Readonly<Record<K, string>>) {
  return (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));
}

const NEW_SPECS: readonly TextFieldSpec<'newKey' | 'label'>[] = [
  {
    key: 'newKey',
    field: 'key',
    id: 'parametro-clave',
    label: 'Clave',
    hint: 'Por ejemplo ICA_MEDELLIN',
    required: true,
  },
  {
    key: 'label',
    field: 'label',
    id: 'parametro-nombre',
    label: 'Nombre',
    required: true,
  },
];

function KindFields({ values, problems, change }: FieldsProps): JSX.Element {
  return (
    <>
      <SelectField
        id="parametro-grupo"
        label="Grupo"
        help="Solo los del grupo IVA aparecen en las cotizaciones."
        options={optionsOf(TAX_GROUPS)}
        value={values.group}
        onChange={(event) => {
          change({ group: event.target.value as TaxGroup });
        }}
      />
      <SelectField
        id="parametro-unidad"
        label="Unidad"
        options={optionsOf(TAX_UNITS)}
        value={values.unit}
        error={problems['unit'] ?? null}
        onChange={(event) => {
          change({ unit: event.target.value as TaxUnit });
        }}
      />
    </>
  );
}

function NewParameterFields({ values, problems, change }: FieldsProps): JSX.Element {
  return (
    <>
      <TextFields
        specs={NEW_SPECS}
        values={values}
        problems={problems}
        onChange={(key, text) => {
          change({ [key]: text });
        }}
      />
      <KindFields values={values} problems={problems} change={change} />
      <CheckboxField
        id="parametro-anual"
        label="Cambia cada 1 de enero"
        hint="Desde el 15 de diciembre, Finanzas recibe un recordatorio cada lunes hasta autorizar el del año nuevo."
        checked={values.annual}
        onChange={(annual) => {
          change({ annual });
        }}
      />
    </>
  );
}

function valueSpecs(unit: TaxUnit, dated: boolean): TextFieldSpec<'rate' | 'validFrom'>[] {
  const label = `Valor en ${TAX_UNITS[unit].toLowerCase()}`;
  const from = {
    key: 'validFrom',
    field: 'valid_from',
    id: 'parametro-desde',
    label: 'Rige desde',
    type: 'date',
    required: true,
  } as const;
  return [
    { key: 'rate', field: 'rate', id: 'parametro-valor', label, decimal: true, required: true },
    ...(dated ? [from] : []),
  ];
}

function ValueFields(props: FieldsProps & { readonly unit: TaxUnit; readonly dated: boolean }) {
  const { values, problems, change } = props;
  return (
    <>
      <TextFields
        specs={valueSpecs(props.unit, props.dated)}
        values={values}
        problems={problems}
        onChange={(key, text) => {
          change({ [key]: text });
        }}
      />
      <TextareaField
        id="parametro-fundamento"
        label="Fundamento legal"
        help="La norma y el artículo donde está el valor, para que quien autoriza lo verifique."
        required
        value={values.legalBasis}
        error={problems['legal_basis'] ?? null}
        onChange={(event) => {
          change({ legalBasis: event.target.value });
        }}
      />
      <CheckboxField
        id="parametro-por-confirmar"
        label="Por confirmar"
        hint="Márquela si la norma aún no sale o no la ha verificado. Mientras esté marcada no se puede autorizar."
        checked={values.tentative}
        onChange={(tentative) => {
          change({ tentative });
        }}
      />
    </>
  );
}

interface TaxFormProps {
  readonly taxes: readonly TaxParameterSummary[];
  /** Parámetro elegido al abrir; si falta, el primero de la lista. */
  readonly initialKey?: string;
  /** Valor por autorizar que se corrige. */
  readonly correcting?: TaxParameterVersion;
  readonly onDone: () => void;
}

function initialValues(props: TaxFormProps): TaxValues {
  const { correcting } = props;
  const key = props.initialKey ?? props.taxes[0]?.key ?? NEW_PARAMETER;
  const unit = props.taxes.find((tax) => tax.key === key)?.unit;
  const rate = (correcting?.rate ?? '').replace(/\.?0+$/u, '');
  return {
    key,
    newKey: '',
    label: '',
    group: 'other_tax',
    unit: 'percent',
    annual: false,
    rate: unit === 'cop' ? rate.replace('.', ',') : rate,
    validFrom: correcting?.valid_from ?? bogotaToday(),
    legalBasis: correcting?.legal_basis ?? '',
    tentative: correcting?.tentative ?? false,
  };
}

function useTaxForm(props: TaxFormProps) {
  const api = useApiClient();
  const { taxes, correcting } = props;
  const [values, setValues] = useState(() => initialValues(props));
  const [problems, setProblems] = useState<Record<string, string>>({});
  const { unit } = kindOf(values, taxes);
  const save = useTaxAction<TaxValues>(
    (current, csrfToken) =>
      correcting === undefined
        ? api.post('/v1/finance/tax-parameters/versions', {
            body: createBody(current, unit),
            csrfToken,
          })
        : api.put(`/v1/finance/tax-parameters/versions/${correcting.id}`, {
            body: valueBody(current, unit),
            version: correcting.version,
            csrfToken,
          }),
    props.onDone,
  );
  const change: Change = (patch) => {
    setValues((current) => ({ ...current, ...patch }));
  };
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const found = problemsOf(values, taxes, correcting !== undefined);
    setProblems(found);
    if (Object.keys(found).length === 0) save.execute(values);
  };
  return { values, problems, unit, save, change, submit };
}

export function TaxForm(props: TaxFormProps): JSX.Element {
  const { values, problems, unit, save, change, submit } = useTaxForm(props);
  const correcting = props.correcting !== undefined;
  const fields = { values, problems, change };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {save.error === null ? null : <FormError error={save.error} />}
      <FormSummary problems={problems} fields={SUMMARY_FIELDS} />
      {correcting ? null : (
        <SelectField
          id="parametro-cual"
          label="Parámetro"
          options={[
            ...props.taxes.map((tax) => ({ value: tax.key, label: tax.label })),
            { value: NEW_PARAMETER, label: 'Un parámetro nuevo' },
          ]}
          value={values.key}
          onChange={(event) => {
            change({ key: event.target.value });
          }}
        />
      )}
      {values.key === NEW_PARAMETER ? <NewParameterFields {...fields} /> : null}
      <ValueFields {...fields} unit={unit} dated={!correcting} />
      <DialogFooter>
        <SubmitButton
          label={correcting ? 'Guardar corrección' : 'Cargar valor'}
          pendingLabel="Guardando…"
          pending={save.pending}
        />
      </DialogFooter>
      {save.dialog}
    </form>
  );
}
