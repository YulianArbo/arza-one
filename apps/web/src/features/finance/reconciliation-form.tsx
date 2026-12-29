'use client';

import {
  invoiceCreatedResponseSchema,
  saveReconciliationSchema,
  type Reconciliation,
  type SaveReconciliation,
} from '@arza/contracts';
import { Button } from '@arza/ui';
import { useState, type JSX } from 'react';

import { FormSummary } from '../../components/form-summary';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { formatPesos } from '../crm/labels';
import { LedgerField, problemsOf, useLedgerAction } from './ledger-ui';

// Formulario de una conciliación bancaria (B32): los saldos del mes y las partidas que explican la
// diferencia.

const FIELDS = [
  { field: 'account', id: 'rec-account', label: 'Cuenta' },
  { field: 'period', id: 'rec-period', label: 'Mes' },
  { field: 'book_balance', id: 'rec-book', label: 'Saldo en libros' },
  { field: 'bank_balance', id: 'rec-bank', label: 'Saldo del banco' },
  { field: 'differences', id: 'rec-item-description', label: 'Partidas' },
];

interface Item {
  description: string;
  amount: string;
}

function useReconciliationForm(current: Reconciliation | undefined, onDone: () => void) {
  const api = useApiClient();
  const [values, setValues] = useState({
    account: current?.account ?? '',
    period: current?.period ?? '',
    book_balance: current?.book_balance ?? '',
    bank_balance: current?.bank_balance ?? '',
  });
  const [items, setItems] = useState<Item[]>(current?.differences ?? []);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const action = useLedgerAction<SaveReconciliation>(
    (body, csrfToken) =>
      current === undefined
        ? api.post('/v1/finance/bank-reconciliations', {
            body,
            schema: invoiceCreatedResponseSchema,
            csrfToken,
          })
        : api.put(`/v1/finance/bank-reconciliations/${current.id}`, {
            body,
            version: current.version,
            csrfToken,
          }),
    onDone,
  );
  const submit = (): void => {
    const valid = saveReconciliationSchema.safeParse({ ...values, differences: items });
    setProblems(valid.success ? {} : problemsOf(valid.error));
    if (valid.success) action.execute(valid.data);
  };
  const set = (name: keyof typeof values) => (value: string) => {
    setValues((now) => ({ ...now, [name]: value }));
  };
  return { values, set, items, setItems, problems, action, submit };
}

export function ReconciliationForm(props: {
  readonly current?: Reconciliation;
  readonly onDone: () => void;
}): JSX.Element {
  const form = useReconciliationForm(props.current, props.onDone);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        form.submit();
      }}
    >
      <FormSummary problems={form.problems} fields={FIELDS} />
      <BalanceFields form={form} />
      <ItemsEditor items={form.items} setItems={form.setItems} />
      {form.action.error === null ? null : <FormError error={form.action.error} />}
      <SubmitButton
        label="Guardar conciliación"
        pendingLabel="Guardando…"
        pending={form.action.pending}
      />
      {form.action.dialog}
    </form>
  );
}

const BALANCE_INPUTS = [
  { name: 'account', id: 'rec-account', label: 'Cuenta' },
  { name: 'period', id: 'rec-period', label: 'Mes', type: 'month' },
  { name: 'book_balance', id: 'rec-book', label: 'Saldo en libros', decimal: true },
  { name: 'bank_balance', id: 'rec-bank', label: 'Saldo del banco', decimal: true },
] as const;

function BalanceFields({
  form,
}: {
  readonly form: ReturnType<typeof useReconciliationForm>;
}): JSX.Element {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {BALANCE_INPUTS.map((input) => (
        <LedgerField
          key={input.name}
          id={input.id}
          label={input.label}
          type={'type' in input ? input.type : 'text'}
          decimal={'decimal' in input}
          value={form.values[input.name]}
          onChange={form.set(input.name)}
          error={form.problems[input.name]}
        />
      ))}
    </div>
  );
}

function ItemsEditor(props: {
  readonly items: Item[];
  readonly setItems: (items: Item[]) => void;
}): JSX.Element {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">
        Partidas que explican la diferencia (negativo si resta)
      </legend>
      <ul className="flex flex-col gap-1 text-sm">
        {props.items.map((item, index) => (
          <li
            key={`${item.description}-${String(index)}`}
            className="flex items-center justify-between gap-2"
          >
            <span>
              {item.description}: {formatPesos(item.amount)}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={`Quitar la partida ${item.description}`}
              onClick={() => {
                props.setItems(props.items.filter((_, i) => i !== index));
              }}
            >
              Quitar
            </Button>
          </li>
        ))}
      </ul>
      <NewItem
        onAdd={(item) => {
          props.setItems([...props.items, item]);
        }}
      />
    </fieldset>
  );
}

function NewItem({ onAdd }: { readonly onAdd: (item: Item) => void }): JSX.Element {
  const [draft, setDraft] = useState<Item>({ description: '', amount: '' });
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
      <LedgerField
        id="rec-item-description"
        label="Partida"
        help="El movimiento que aparece en el banco y no en los libros, o al revés."
        value={draft.description}
        onChange={(description) => {
          setDraft({ ...draft, description });
        }}
      />
      <LedgerField
        id="rec-item-amount"
        label="Valor"
        decimal
        value={draft.amount}
        onChange={(amount) => {
          setDraft({ ...draft, amount });
        }}
      />
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          onAdd(draft);
          setDraft({ description: '', amount: '' });
        }}
      >
        Agregar partida
      </Button>
    </div>
  );
}
