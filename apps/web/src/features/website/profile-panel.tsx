'use client';

import {
  SITE_SOCIAL_NETWORKS,
  saveSiteProfileSchema,
  type SiteProfile,
  type SiteSocialNetwork,
} from '@arza/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, FormField } from '@arza/ui';
import Link from 'next/link';
import { useState, type JSX, type SubmitEvent } from 'react';

import { FormSummary } from '../../components/form-summary';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { QueryState } from '../administration/query-state';
import { useSaveSiteProfile, useSiteProfile } from './queries';

// Sitio web › Datos de la empresa (vitrina inmersiva, E4, 12/2026): teléfono, WhatsApp, correo,
// horario y redes sociales que muestra el sitio público. Un dato vacío no se muestra en el sitio.
// La razón social, el NIT y la dirección vienen de la empresa y de su sede principal.

const NETWORKS = Object.keys(SITE_SOCIAL_NETWORKS) as SiteSocialNetwork[];

type ContactField = 'phone' | 'whatsapp' | 'email' | 'hours';
type Values = Record<ContactField | SiteSocialNetwork, string>;

const CONTACT_FIELDS: readonly { readonly field: ContactField; readonly label: string }[] = [
  { field: 'phone', label: 'Teléfono de atención' },
  { field: 'whatsapp', label: 'WhatsApp, con indicativo (por ejemplo, +57 300 000 0000)' },
  { field: 'email', label: 'Correo comercial' },
  { field: 'hours', label: 'Horario de atención (por ejemplo, lunes a viernes, 8:00 a 5:00)' },
];

function initialValues(profile: SiteProfile): Values {
  const social = Object.fromEntries(
    NETWORKS.map((network) => [network, profile.social[network] ?? '']),
  ) as Record<SiteSocialNetwork, string>;
  return {
    phone: profile.phone ?? '',
    whatsapp: profile.whatsapp ?? '',
    email: profile.email ?? '',
    hours: profile.hours ?? '',
    ...social,
  };
}

function toBody(values: Values): object {
  return {
    phone: values.phone,
    whatsapp: values.whatsapp,
    email: values.email,
    hours: values.hours,
    social: Object.fromEntries(NETWORKS.map((network) => [network, values[network]])),
  };
}

function problemsOf(values: Values): Record<string, string> {
  const result = saveSiteProfileSchema.safeParse(toBody(values));
  if (result.success) return {};
  const found: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] === 'social' ? issue.path[1] : issue.path[0]);
    found[field] ??= issue.message;
  }
  return found;
}

const SUMMARY = [
  ...CONTACT_FIELDS.map((item) => ({
    field: item.field,
    id: `datos-${item.field}`,
    label: item.label,
  })),
  ...NETWORKS.map((network) => ({
    field: network,
    id: `datos-${network}`,
    label: SITE_SOCIAL_NETWORKS[network].label,
  })),
];

function CompanyFacts({ profile }: { readonly profile: SiteProfile }): JSX.Element {
  const facts = [
    { label: 'Razón social', value: profile.legal_name },
    { label: 'NIT', value: profile.tax_id },
    { label: 'Dirección de la sede principal', value: profile.address },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Lo que viene de la empresa</CardTitle>
        <CardDescription>
          Se cambian en{' '}
          <Link
            href="/app/administracion/empresa"
            className="text-primary underline underline-offset-4"
          >
            Administración › Empresa
          </Link>
          ; la dirección es la de la sede principal activa.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-3 sm:grid-cols-3">
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-col gap-0.5">
              <dt className="text-sm text-muted-foreground">{fact.label}</dt>
              <dd className="font-medium break-words">{fact.value ?? 'Sin registrar'}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function ProfileFields(props: {
  readonly values: Values;
  readonly problems: Record<string, string>;
  readonly onChange: (field: keyof Values, value: string) => void;
}): JSX.Element {
  const field = (name: keyof Values, label: string): JSX.Element => (
    <FormField
      key={name}
      id={`datos-${name}`}
      label={label}
      value={props.values[name]}
      error={props.problems[name] ?? null}
      onChange={(event) => {
        props.onChange(name, event.target.value);
      }}
    />
  );
  return (
    <>
      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="mb-2 font-medium">Contacto</legend>
        {CONTACT_FIELDS.map((item) => field(item.field, item.label))}
      </fieldset>
      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="mb-2 font-medium">
          Redes sociales (dirección completa con https://)
        </legend>
        {NETWORKS.map((network) => field(network, SITE_SOCIAL_NETWORKS[network].label))}
      </fieldset>
    </>
  );
}

function ProfileForm({ profile }: { readonly profile: SiteProfile }): JSX.Element {
  const save = useSaveSiteProfile();
  const [values, setValues] = useState(() => initialValues(profile));
  const [problems, setProblems] = useState<Record<string, string>>({});
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const found = problemsOf(values);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    save.execute({
      version: profile.version,
      body: saveSiteProfileSchema.parse(toBody(values)),
    });
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <FormSummary problems={problems} fields={SUMMARY} />
      {save.error === null ? null : <FormError error={save.error} />}
      <ProfileFields
        values={values}
        problems={problems}
        onChange={(name, value) => {
          setValues({ ...values, [name]: value });
        }}
      />
      <p className="text-sm text-muted-foreground">
        Un dato vacío no se muestra en el sitio. Lo guardado se ve de inmediato.
      </p>
      <SubmitButton label="Guardar datos" pendingLabel="Guardando…" pending={save.pending} />
      {save.dialog}
    </form>
  );
}

export function ProfilePanel(): JSX.Element {
  const query = useSiteProfile();
  return (
    <QueryState query={query} loadingLabel="Cargando los datos de la empresa">
      {(profile) => (
        <div className="flex flex-col gap-6">
          <CompanyFacts profile={profile} />
          <ProfileForm key={String(profile.version)} profile={profile} />
        </div>
      )}
    </QueryState>
  );
}
