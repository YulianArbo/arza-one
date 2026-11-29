'use client';

import {
  employeeContactSchema,
  myEmployeeContactSchema,
  type EmployeeContact,
  type MyEmployeeContact,
} from '@arza/contracts';
import { Button, HighlightCard, Input, Label } from '@arza/ui';
import { useState, type JSX, type SubmitEvent } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';
import { QueryState } from '../administration/query-state';
import { useHrQuery } from '../hr/hr-queries';

const PATH = '/v1/hr/me/contact';
type Relative = EmployeeContact['relatives'][number] & { id: string };

function ContactField(props: {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly type?: 'email' | 'tel';
  readonly maxLength: number;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={props.id}>{props.label}</Label>
      <Input
        id={props.id}
        type={props.type ?? 'text'}
        value={props.value}
        maxLength={props.maxLength}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
    </div>
  );
}

function RelativeRow(props: {
  readonly row: Relative;
  readonly number: number;
  readonly onChange: (patch: Partial<Relative>) => void;
  readonly onRemove: () => void;
}): JSX.Element {
  return (
    <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
      <ContactField
        id={`familiar-nombre-${props.row.id}`}
        label={`Nombre del familiar ${String(props.number)}`}
        value={props.row.name}
        maxLength={120}
        onChange={(name) => {
          props.onChange({ name });
        }}
      />
      <ContactField
        id={`familiar-parentesco-${props.row.id}`}
        label="Parentesco"
        value={props.row.relationship}
        maxLength={60}
        onChange={(relationship) => {
          props.onChange({ relationship });
        }}
      />
      <Button type="button" variant="outline" onClick={props.onRemove}>
        Quitar familiar
      </Button>
    </div>
  );
}

function Relatives({
  rows,
  onChange,
}: {
  readonly rows: Relative[];
  readonly onChange: (rows: Relative[]) => void;
}): JSX.Element {
  const update = (id: string, patch: Partial<Relative>) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="font-medium">Familiares</legend>
      {rows.map((row, index) => (
        <RelativeRow
          key={row.id}
          row={row}
          number={index + 1}
          onChange={(patch) => {
            update(row.id, patch);
          }}
          onRemove={() => {
            onChange(rows.filter((item) => item.id !== row.id));
          }}
        />
      ))}
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={rows.length >= 20}
        onClick={() => {
          onChange([...rows, { id: crypto.randomUUID(), name: '', relationship: '' }]);
        }}
      >
        Agregar familiar
      </Button>
    </fieldset>
  );
}

const nullable = (value: string) => (value === '' ? null : value);

function useContactForm({ contact, version }: MyEmployeeContact, refresh: () => void) {
  const api = useApiClient();
  const [details, setDetails] = useState(contact);
  const [relatives, setRelatives] = useState(() =>
    contact.relatives.map((row, index) => ({ ...row, id: String(index) })),
  );
  const [error, setError] = useState('');
  const save = useAdminAction<EmployeeContact>({
    run: (body, csrfToken) => api.put(PATH, { body, csrfToken, version }),
    invalidate: [],
    onSuccess: refresh,
  });
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const parsed = employeeContactSchema.safeParse({
      ...details,
      relatives: relatives.map(({ name, relationship }) => ({ name, relationship })),
    });
    if (!parsed.success) {
      setError(
        'Revise que el correo, los teléfonos, el contacto de emergencia y los familiares estén completos y tengan un formato válido.',
      );
      return;
    }
    setError('');
    save.execute(parsed.data);
  }
  return { details, setDetails, relatives, setRelatives, error, save, submit };
}

const CONTACT_FIELDS = [
  { key: 'personal_email', label: 'Correo personal', type: 'email', maxLength: 254 },
  { key: 'personal_phone', label: 'Teléfono personal', type: 'tel', maxLength: 30 },
  { key: 'address', label: 'Dirección', type: 'text', maxLength: 240 },
] as const;

const EMERGENCY_FIELDS = [
  { key: 'name', label: 'Contacto de emergencia', type: 'text', maxLength: 120 },
  { key: 'phone', label: 'Teléfono de emergencia', type: 'tel', maxLength: 30 },
] as const;

function contactInputType(type: 'text' | 'email' | 'tel') {
  return type === 'text' ? {} : { type };
}

function EmergencyFields({
  form,
}: {
  readonly form: ReturnType<typeof useContactForm>;
}): JSX.Element {
  const { details, setDetails } = form;
  const setEmergency = (patch: Partial<NonNullable<EmployeeContact['emergency_contact']>>) => {
    const contact = { name: '', phone: '', ...details.emergency_contact, ...patch };
    setDetails({
      ...details,
      emergency_contact: contact.name === '' && contact.phone === '' ? null : contact,
    });
  };
  return (
    <>
      {EMERGENCY_FIELDS.map(({ key, label, type, maxLength }) => (
        <ContactField
          key={key}
          id={`perfil-emergencia-${key}`}
          label={label}
          maxLength={maxLength}
          {...contactInputType(type)}
          value={details.emergency_contact?.[key] ?? ''}
          onChange={(value) => {
            setEmergency({ [key]: value });
          }}
        />
      ))}
    </>
  );
}

function ContactDetails({
  form,
}: {
  readonly form: ReturnType<typeof useContactForm>;
}): JSX.Element {
  const { details, setDetails } = form;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {CONTACT_FIELDS.map(({ key, label, type, maxLength }) => (
        <ContactField
          key={key}
          id={`perfil-${key}`}
          label={label}
          maxLength={maxLength}
          {...contactInputType(type)}
          value={details[key] ?? ''}
          onChange={(value) => {
            setDetails({ ...details, [key]: nullable(value) });
          }}
        />
      ))}
      <EmergencyFields form={form} />
    </div>
  );
}

function ContactForm({
  value,
  refresh,
}: {
  readonly value: MyEmployeeContact;
  readonly refresh: () => void;
}): JSX.Element {
  const form = useContactForm(value, refresh);
  return (
    <form className="flex flex-col gap-4" onSubmit={form.submit}>
      <ContactDetails form={form} />
      <Relatives rows={form.relatives} onChange={form.setRelatives} />
      {form.error === '' ? null : <p role="alert">{form.error}</p>}
      {form.save.error === null ? null : <FormError error={form.save.error} />}
      {form.save.error === null ? null : (
        <Button className="self-start" type="button" variant="outline" onClick={refresh}>
          Volver a consultar los datos guardados
        </Button>
      )}
      {form.save.dialog}
      <Button className="self-start" type="submit" disabled={form.save.pending}>
        {form.save.pending ? 'Guardando…' : 'Guardar datos de contacto'}
      </Button>
    </form>
  );
}

export function ProfileContact(): JSX.Element {
  const query = useHrQuery(PATH, myEmployeeContactSchema);
  return (
    <HighlightCard title="Contacto personal y familiares">
      <QueryState query={query} loadingLabel="Cargando su información de contacto">
        {(value) => (
          <ContactForm
            key={value.version}
            value={value}
            refresh={() => {
              void query.refetch();
            }}
          />
        )}
      </QueryState>
    </HighlightCard>
  );
}
