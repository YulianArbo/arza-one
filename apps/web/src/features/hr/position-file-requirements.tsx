'use client';

import {
  catalogDetailResponseSchema,
  FILE_ITEM_PLACES,
  FILE_ITEMS,
  positionFileRequirementsSchema,
  SYSTEM_FILE_ITEMS,
  updatePositionFileRequirementsSchema,
  type FileItem,
  type PositionFileRequirements,
  type UpdatePositionFileRequirements,
} from '@arza/contracts';
import { useState, type JSX, type SubmitEvent } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { QueryState } from '../administration/query-state';
import { NewRecord } from '../finance/ledger-ui';
import { CheckboxField, TextInput } from '../organization/record-dialog';
import { FormProblem } from '../sst/form-problem';
import { useHrAction, useHrQuery } from './hr-queries';

// Soportes del expediente según el cargo (B51, E3): qué ítems de RE-GTH-002 no aplican, con su
// justificación, y qué soportes adicionales de la lista de la empresa pide el cargo.

const EXTRA_ITEMS = 'hr_file_extra_items';
const EDITABLE_ITEMS = (Object.keys(FILE_ITEMS) as FileItem[]).filter(
  (item) => !SYSTEM_FILE_ITEMS.includes(item) && FILE_ITEM_PLACES[item].number !== null,
);

interface Draft {
  readonly notApplicable: ReadonlyMap<FileItem, string>;
  readonly additional: ReadonlySet<string>;
}

function draftOf(current: PositionFileRequirements): Draft {
  return {
    notApplicable: new Map(
      current.not_applicable.map(({ item, justification }) => [item, justification]),
    ),
    additional: new Set(current.additional.map(({ code }) => code)),
  };
}

function toggled<K, V>(map: ReadonlyMap<K, V>, key: K, value: V | null): Map<K, V> {
  const next = new Map(map);
  if (value === null) next.delete(key);
  else next.set(key, value);
  return next;
}

function NotApplicableItem(props: {
  readonly item: FileItem;
  readonly draft: Draft;
  readonly onChange: (draft: Draft) => void;
}): JSX.Element {
  const { item, draft } = props;
  const justification = draft.notApplicable.get(item);
  const set = (value: string | null) => {
    props.onChange({ ...draft, notApplicable: toggled(draft.notApplicable, item, value) });
  };
  return (
    <li className="space-y-2 p-2">
      <CheckboxField
        id={`no-aplica-${item}`}
        label={`${String(FILE_ITEM_PLACES[item].number)}. ${FILE_ITEMS[item]}: no aplica`}
        checked={justification !== undefined}
        onChange={(checked) => {
          set(checked ? '' : null);
        }}
      />
      {justification === undefined ? null : (
        <TextInput
          id={`justificacion-${item}`}
          label="Justificación"
          value={justification}
          maxLength={500}
          onValue={set}
        />
      )}
    </li>
  );
}

function ExtraItems(props: {
  readonly draft: Draft;
  readonly onChange: (draft: Draft) => void;
}): JSX.Element {
  const query = useHrQuery(`/v1/catalogs/${EXTRA_ITEMS}`, catalogDetailResponseSchema);
  const { draft } = props;
  return (
    <QueryState query={query} loadingLabel="Cargando soportes adicionales">
      {({ items }) => (
        <ul className="divide-y rounded-md border">
          {items
            .filter(({ is_active, code }) => is_active || draft.additional.has(code))
            .map(({ code, label }) => (
              <li key={code} className="p-2">
                <CheckboxField
                  id={`adicional-${code}`}
                  label={label}
                  checked={draft.additional.has(code)}
                  onChange={(checked) => {
                    const next = new Set(draft.additional);
                    if (checked) next.add(code);
                    else next.delete(code);
                    props.onChange({ ...draft, additional: next });
                  }}
                />
              </li>
            ))}
        </ul>
      )}
    </QueryState>
  );
}

function requestOf(draft: Draft): object {
  return {
    not_applicable: [...draft.notApplicable].map(([item, justification]) => ({
      item,
      justification,
    })),
    additional: [...draft.additional],
  };
}

function RequirementsForm(props: {
  readonly path: string;
  readonly current: PositionFileRequirements;
  readonly onDone: () => void;
}): JSX.Element {
  const api = useApiClient();
  const [draft, setDraft] = useState(() => draftOf(props.current));
  const [problem, setProblem] = useState<string | null>(null);
  const action = useHrAction(
    (body: UpdatePositionFileRequirements, csrfToken: string) =>
      api.put(props.path, { body, csrfToken }),
    props.onDone,
  );
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = updatePositionFileRequirementsSchema.safeParse(requestOf(draft));
    setProblem(input.success ? null : 'Justifique cada ítem que no aplica (mínimo 5 caracteres).');
    if (input.success) action.execute(input.data);
  };
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
      <h3 className="font-semibold">Ítems de RE-GTH-002 que no aplican al cargo</h3>
      <ul className="max-h-72 divide-y overflow-y-auto rounded-md border">
        {EDITABLE_ITEMS.map((item) => (
          <NotApplicableItem key={item} item={item} draft={draft} onChange={setDraft} />
        ))}
      </ul>
      <h3 className="font-semibold">Soportes adicionales que pide el cargo</h3>
      <ExtraItems draft={draft} onChange={setDraft} />
      <FormProblem text={problem} />
      {action.error === null ? null : <FormError error={action.error} />}
      <SubmitButton label="Guardar soportes" pendingLabel="Guardando…" pending={action.pending} />
      {action.dialog}
    </form>
  );
}

function RequirementsLoader(props: {
  readonly positionId: string;
  readonly onDone: () => void;
}): JSX.Element {
  const path = `/v1/hr/positions/${props.positionId}/file-requirements`;
  const query = useHrQuery(path, positionFileRequirementsSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando soportes del cargo">
      {(current) => <RequirementsForm path={path} current={current} onDone={props.onDone} />}
    </QueryState>
  );
}

export function PositionFileRequirementsDialog(props: {
  readonly positionId: string;
  readonly positionName: string;
  readonly allowed: boolean;
}): JSX.Element {
  return (
    <NewRecord
      allowed={props.allowed}
      variant="outline"
      label="Soportes del expediente"
      ariaLabel={`Soportes del expediente del cargo ${props.positionName}`}
      title={`Soportes del expediente: ${props.positionName}`}
      description="Aplica a todas las personas con este cargo. Lo que defina el cargo principal marca los ítems que no aplican; cada cargo vigente suma sus soportes adicionales."
    >
      {(close) => <RequirementsLoader positionId={props.positionId} onDone={close} />}
    </NewRecord>
  );
}
