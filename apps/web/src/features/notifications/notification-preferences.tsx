'use client';

import {
  PLATFORM_ONLY_KINDS,
  type NotificationKind,
  type NotificationPreferences,
} from '@arza/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@arza/ui';
import { useState, type JSX, type SubmitEvent } from 'react';

import { FormError, FormSuccess } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { QueryState } from '../administration/query-state';
import { CheckboxField } from '../organization/record-dialog';
import { usePreferences, useSavePreferences } from './queries';

const URGENT_HINT =
  'Es urgente: llega siempre por correo y al instante, también fuera de la jornada.';
const DEFERRED_HINT = 'Fuera de la jornada, el correo espera al inicio de la siguiente.';

function EmailChoice(props: {
  readonly item: NotificationPreferences['items'][number];
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}): JSX.Element {
  if (props.item.urgent) {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{props.item.label}</p>
        <p className="text-xs text-muted-foreground">{URGENT_HINT}</p>
      </div>
    );
  }
  return (
    <CheckboxField
      id={`correo-${props.item.kind}`}
      label={props.item.label}
      hint={DEFERRED_HINT}
      checked={props.checked}
      onChange={props.onChange}
    />
  );
}

function SaveArea({ save }: { readonly save: ReturnType<typeof useSavePreferences> }): JSX.Element {
  return (
    <>
      {save.error === null ? null : <FormError error={save.error} />}
      {save.result === undefined ? null : <FormSuccess message="Preferencias guardadas." />}
      <SubmitButton
        label="Guardar preferencias"
        pendingLabel="Guardando…"
        pending={save.pending}
        className="self-start"
      />
      {save.dialog}
    </>
  );
}

function byEmail({ kind }: { readonly kind: NotificationKind }): boolean {
  return !(PLATFORM_ONLY_KINDS as readonly string[]).includes(kind);
}

type Items = NotificationPreferences['items'];
type Choices = ReadonlyMap<NotificationKind, boolean>;

interface ChoicesProps {
  readonly items: Items;
  readonly choices: Choices;
  readonly onChange: (choices: Choices) => void;
}

function EmailChoices({ items, choices, onChange }: ChoicesProps): JSX.Element {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">Recibir también por correo</legend>
      {items.filter(byEmail).map((item) => (
        <EmailChoice
          key={item.kind}
          item={item}
          checked={choices.get(item.kind) ?? true}
          onChange={(checked) => {
            onChange(new Map(choices).set(item.kind, checked));
          }}
        />
      ))}
    </fieldset>
  );
}

/** Los avisos que se pueden apagar también en la campanita (B53). */
function PlatformChoices({ items, choices, onChange }: ChoicesProps): JSX.Element | null {
  const optional = items.filter((item) => item.in_app !== undefined);
  if (optional.length === 0) return null;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">Recibir en la plataforma</legend>
      {optional.map((item) => (
        <CheckboxField
          key={item.kind}
          id={`plataforma-${item.kind}`}
          label={item.label}
          hint="Llega a la campanita de ARZA ONE."
          checked={choices.get(item.kind) ?? true}
          onChange={(checked) => {
            onChange(new Map(choices).set(item.kind, checked));
          }}
        />
      ))}
    </fieldset>
  );
}

function PreferencesForm({ initial }: { readonly initial: NotificationPreferences }): JSX.Element {
  const { items } = initial;
  const [email, setEmail] = useState<Choices>(new Map(items.map((i) => [i.kind, i.email])));
  const [inApp, setInApp] = useState<Choices>(
    new Map(items.map((i) => [i.kind, i.in_app ?? true])),
  );
  const save = useSavePreferences();
  const change = (set: (choices: Choices) => void) => (choices: Choices) => {
    save.reset();
    set(choices);
  };
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    save.execute({
      items: items.map((item) => ({
        kind: item.kind,
        email: email.get(item.kind) ?? true,
        ...(item.in_app === undefined ? {} : { in_app: inApp.get(item.kind) ?? true }),
      })),
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-6" aria-label="Preferencias de aviso">
      <EmailChoices items={items} choices={email} onChange={change(setEmail)} />
      <PlatformChoices items={items} choices={inApp} onChange={change(setInApp)} />
      <SaveArea save={save} />
    </form>
  );
}

/** Mi perfil › Avisos (B16): qué avisos llegan también por correo. */
export function NotificationPreferencesPanel(): JSX.Element {
  const preferences = usePreferences();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sus avisos</CardTitle>
        <CardDescription>
          Sus avisos llegan a la campanita de ARZA ONE. Aquí decide cuáles quiere recibir también en
          su correo y apaga los que son opcionales.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <QueryState query={preferences} loadingLabel="Cargando sus preferencias">
          {(data) => <PreferencesForm initial={data} />}
        </QueryState>
      </CardContent>
    </Card>
  );
}
