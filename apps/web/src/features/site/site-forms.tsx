'use client';

import { formReceiptSchema, type FormNotice, type FormReceipt } from '@arza/contracts';
import { Alert, AlertDescription, LoadingState, TextareaField } from '@arza/ui';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import { useState, type JSX, type ReactNode, type SubmitEvent } from 'react';

import { FormSummary } from '../../components/form-summary';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import {
  ConsentBox,
  EMPTY_VISITOR,
  Honeypot,
  MarketingBox,
  offersMarketing,
  VisitorFields,
  useFormNotice,
  visitorBody,
  visitorProblems,
  visitorSummary,
  type VisitorValues,
} from './site-form-parts';

// Formularios de contacto y cotización del sitio (B41, ficha 17.18; decisión 7): lo común y el de
// contacto; el de cotización, por pasos, está en quote-form.tsx. Al enviarlos, la
// referencia aparece en pantalla y la confirmación llega al correo; un consultor de Comercial
// recibe la tarea de contactar a la persona.

type Kind = 'contact' | 'quote';

export interface FormValues extends VisitorValues {
  readonly detail: string;
  readonly service: string;
  readonly timeframe: string;
}

function problemsOf(kind: Kind, values: FormValues): Record<string, string> {
  const found = visitorProblems(values);
  const min = kind === 'contact' ? 10 : 20;
  if (values.detail.trim().length < min)
    found['detail'] = `Cuéntenos un poco más (al menos ${String(min)} letras).`;
  if (kind === 'quote' && values.service === '') found['service'] = 'Elija un servicio.';
  return found;
}

function bodyOf(kind: Kind, values: FormValues, notice: FormNotice): object {
  const base = visitorBody(values, notice);
  if (kind === 'contact') return { ...base, message: values.detail.trim() };
  return {
    ...base,
    service: values.service,
    timeframe: values.timeframe,
    description: values.detail.trim(),
  };
}

function Received({ receipt }: { readonly receipt: FormReceipt }): JSX.Element {
  return (
    <Alert tone="success" role="status">
      <AlertDescription className="flex flex-col gap-2">
        <span>
          Recibimos su solicitud. Su referencia es <strong>{receipt.code}</strong>.
        </span>
        <span>
          En unos minutos le llega la confirmación al correo. Un consultor le escribirá para
          continuar.
        </span>
      </AlertDescription>
    </Alert>
  );
}

export interface SiteForm {
  readonly values: FormValues;
  readonly problems: Record<string, string>;
  readonly set: (patch: Partial<FormValues>) => void;
  /** Revisa todo o solo los campos de un paso; true si no falta nada. */
  readonly check: (fields?: readonly string[]) => boolean;
  readonly submit: (notice: FormNotice) => void;
  readonly send: UseMutationResult<FormReceipt, Error, object>;
}

export function useSiteForm(kind: Kind): SiteForm {
  const api = useApiClient();
  const [values, setValues] = useState<FormValues>({
    ...EMPTY_VISITOR,
    detail: '',
    service: '',
    timeframe: 'quarter',
  });
  const [problems, setProblems] = useState<Record<string, string>>({});
  const send = useMutation({
    mutationFn: (body: object) =>
      api.post(`/v1/public/forms/${kind}`, { body, schema: formReceiptSchema }),
  });
  const set = (patch: Partial<FormValues>): void => {
    setValues({ ...values, ...patch });
  };
  const check = (fields?: readonly string[]): boolean => {
    const found = Object.fromEntries(
      Object.entries(problemsOf(kind, values)).filter(([field]) => fields?.includes(field) ?? true),
    );
    setProblems(found);
    return Object.keys(found).length === 0;
  };
  const submit = (notice: FormNotice): void => {
    if (check()) send.mutate(bodyOf(kind, values, notice));
  };
  return { values, problems, set, check, submit, send };
}

export interface DetailProps {
  readonly notice: FormNotice;
  readonly prefix: string;
  readonly detailLabel: string;
}

/** La autorización obligatoria y, si el aviso la ofrece, la casilla comercial opcional. */
function Consents(props: {
  readonly form: DetailProps;
  readonly values: FormValues;
  readonly problems: Record<string, string>;
  readonly set: (patch: Partial<FormValues>) => void;
}): JSX.Element {
  const { form, values, problems, set } = props;
  return (
    <>
      <ConsentBox
        prefix={form.prefix}
        notice={form.notice}
        checked={values.accepts}
        problem={problems['accept_privacy']}
        onChange={(accepts) => {
          set({ accepts });
        }}
      />
      {offersMarketing(form.notice) ? (
        <MarketingBox
          prefix={form.prefix}
          checked={values.acceptsMarketing}
          onChange={(acceptsMarketing) => {
            set({ acceptsMarketing });
          }}
        />
      ) : null}
    </>
  );
}

/** Detalle, autorización y campo trampa: lo que sigue a los datos de la persona. */
export function DetailAndConsent(props: {
  readonly form: DetailProps;
  readonly values: FormValues;
  readonly problems: Record<string, string>;
  readonly set: (patch: Partial<FormValues>) => void;
}): JSX.Element {
  const { form, values, problems, set } = props;
  return (
    <>
      <TextareaField
        id={`${form.prefix}-detalle`}
        label={form.detailLabel}
        value={values.detail}
        error={problems['detail'] ?? null}
        onChange={(event) => {
          set({ detail: event.target.value });
        }}
      />
      <Consents form={form} values={values} problems={problems} set={set} />
      <Honeypot
        prefix={form.prefix}
        value={values.nickname}
        onChange={(nickname) => {
          set({ nickname });
        }}
      />
    </>
  );
}

const CONTACT = { prefix: 'contacto', detailLabel: 'Su mensaje' } as const;

const CONTACT_FIELDS = [
  ...visitorSummary(CONTACT.prefix),
  { field: 'detail', id: 'contacto-detalle', label: CONTACT.detailLabel },
  { field: 'accept_privacy', id: 'contacto-acepta', label: 'Autorización' },
];

function ContactFields({ notice }: { readonly notice: FormNotice }): JSX.Element {
  const { values, problems, set, submit, send } = useSiteForm('contact');
  if (send.data !== undefined) return <Received receipt={send.data} />;
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    submit(notice);
  };
  return (
    <form noValidate onSubmit={onSubmit} className="relative flex flex-col gap-4">
      <FormSummary problems={problems} fields={CONTACT_FIELDS} />
      {send.isError ? <FormError error={send.error} /> : null}
      <VisitorFields prefix={CONTACT.prefix} values={values} problems={problems} set={set} />
      <DetailAndConsent
        form={{ ...CONTACT, notice }}
        values={values}
        problems={problems}
        set={set}
      />
      <SubmitButton
        label="Enviar mensaje"
        pendingLabel="Enviando…"
        pending={send.isPending}
        className="site-btn site-btn-main"
      />
    </form>
  );
}

/** El formulario, cuando el sitio tiene su aviso de autorización publicado. */
export function WithNotice(props: {
  readonly children: (notice: FormNotice) => ReactNode;
}): JSX.Element {
  const query = useFormNotice();
  if (query.data === undefined && !query.isError) return <LoadingState label="Cargando" />;
  const notice = query.data?.notice ?? null;
  if (notice === null) {
    return (
      <Alert tone="info">
        <AlertDescription>
          El formulario no está disponible en este momento. Escríbanos por los medios de contacto.
        </AlertDescription>
      </Alert>
    );
  }
  return <>{props.children(notice)}</>;
}

export function ContactForm(): JSX.Element {
  return <WithNotice>{(notice) => <ContactFields notice={notice} />}</WithNotice>;
}
