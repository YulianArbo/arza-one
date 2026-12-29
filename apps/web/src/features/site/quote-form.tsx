'use client';

import {
  QUOTE_TIMEFRAMES,
  SITE_SERVICES,
  type FormNotice,
  type FormReceipt,
  type SiteService,
} from '@arza/contracts';
import { SelectField } from '@arza/ui';
import { useSearchParams } from 'next/navigation';
import {
  Suspense,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type JSX,
  type SubmitEvent,
} from 'react';

import { FormSummary } from '../../components/form-summary';
import { useHydrated } from '../../lib/hydration/use-hydrated';
import { FormError } from '../access/form-alert';
import { QUOTE_SERVICE_PARAM, SERVICES } from './site-content';
import { VisitorFields, visitorSummary } from './site-form-parts';
import { DetailAndConsent, WithNotice, useSiteForm, type FormValues } from './site-forms';
import { GoIcon, SiteIcon } from './site-icons';
import { OldAnchors, SiteTitle, siteButton } from './site-sections';

// Cotización en tres pasos (vitrina «Retícula viva», 12/2026) sobre el formulario del B41: mismos
// datos, misma autorización y misma referencia. Cada paso revisa lo suyo antes de seguir.

const PREFIX = 'cotizar';
const DETAIL_LABEL = 'Cuéntenos de su proyecto';

const FIELDS = [
  { field: 'service', id: 'cotizar-servicio', label: 'Servicio' },
  ...visitorSummary(PREFIX),
  { field: 'detail', id: `${PREFIX}-detalle`, label: DETAIL_LABEL },
  { field: 'accept_privacy', id: `${PREFIX}-acepta`, label: 'Autorización' },
];

const STEPS = [
  { name: 'Servicio', title: '¿Qué servicio le interesa?', fields: ['service'] },
  {
    name: 'Empresa y contacto',
    title: 'Empresa y contacto',
    fields: ['first_name', 'last_name', 'email', 'phone'],
  },
  { name: 'Detalle', title: 'Cuéntenos el detalle', fields: ['detail', 'accept_privacy'] },
] as const;
const LAST = STEPS.length - 1;

const TIMEFRAME_OPTIONS = Object.entries(QUOTE_TIMEFRAMES).map(([value, label]) => ({
  value,
  label,
}));

type SetValues = (patch: Partial<FormValues>) => void;

function isSiteService(value: string | null): value is SiteService {
  return value !== null && Object.hasOwn(SITE_SERVICES, value);
}

/**
 * Deja elegido el servicio que trae la dirección (/?servicio=saas#cotizar), desde las filas de
 * servicios. Un valor desconocido se ignora; la persona puede cambiarlo y el envío no cambia.
 */
function ServiceFromAddress({ set }: { readonly set: SetValues }): null {
  const wanted = useSearchParams().get(QUOTE_SERVICE_PARAM);
  const choose = useEffectEvent((service: SiteService) => {
    set({ service });
  });
  useEffect(() => {
    if (isSiteService(wanted)) choose(wanted);
  }, [wanted]);
  return null;
}

function ServiceStep(props: {
  readonly value: string;
  readonly problem: string | undefined;
  readonly set: SetValues;
}): JSX.Element {
  return (
    <fieldset aria-describedby={props.problem === undefined ? undefined : 'cotizar-servicio-error'}>
      <legend className="sr-only">Servicio que le interesa</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {SERVICES.map((service, index) => (
          <label key={service.key} className="site-choice">
            <input
              type="radio"
              name="servicio"
              id={index === 0 ? 'cotizar-servicio' : undefined}
              value={service.key}
              checked={props.value === service.key}
              aria-describedby={`cotizar-${service.key}`}
              onChange={() => {
                props.set({ service: service.key });
              }}
            />
            <span className="font-medium text-foreground">{SITE_SERVICES[service.key]}</span>
            <span id={`cotizar-${service.key}`} className="text-sm text-muted-foreground">
              {service.text}
            </span>
          </label>
        ))}
      </div>
      {props.problem === undefined ? null : (
        <p id="cotizar-servicio-error" className="mt-2 text-sm text-destructive">
          {props.problem}
        </p>
      )}
    </fieldset>
  );
}

function StepFields(props: {
  readonly step: number;
  readonly notice: FormNotice;
  readonly values: FormValues;
  readonly problems: Record<string, string>;
  readonly set: SetValues;
}): JSX.Element {
  const { step, notice, values, problems, set } = props;
  if (step === 0)
    return <ServiceStep value={values.service} problem={problems['service']} set={set} />;
  if (step === 1)
    return <VisitorFields prefix={PREFIX} values={values} problems={problems} set={set} />;
  return (
    <div className="flex flex-col gap-4">
      <SelectField
        id="cotizar-plazo"
        label="¿Cuándo lo necesita?"
        options={TIMEFRAME_OPTIONS}
        value={values.timeframe}
        onChange={(event) => {
          set({ timeframe: event.target.value });
        }}
      />
      <DetailAndConsent
        form={{ notice, prefix: PREFIX, detailLabel: DETAIL_LABEL }}
        values={values}
        problems={problems}
        set={set}
      />
    </div>
  );
}

function Received({ receipt }: { readonly receipt: FormReceipt }): JSX.Element {
  return (
    <div role="status" className="flex flex-col items-start gap-3 py-4">
      <svg viewBox="0 0 48 48" aria-hidden="true" className="site-done size-16">
        <circle cx="24" cy="24" r="22" />
        <path d="M14 24.5l7 7 13-15" pathLength="1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h3 className="text-xl">Recibimos su solicitud.</h3>
      <p>Le escribiremos al correo que dejó con la propuesta: alcance, plazo y valor.</p>
      <p className="site-num text-muted-foreground">
        Su referencia es <strong>{receipt.code}</strong>.
      </p>
    </div>
  );
}

function StepButtons(props: {
  readonly step: number;
  readonly pending: boolean;
  readonly onBack: () => void;
}): JSX.Element {
  const hydrated = useHydrated();
  const last = props.step === LAST;
  return (
    <div className="mt-6 flex flex-wrap justify-between gap-3">
      {props.step === 0 ? null : (
        <button
          type="button"
          disabled={props.pending}
          onClick={props.onBack}
          className={siteButton('soft')}
        >
          Atrás
        </button>
      )}
      <button
        type="submit"
        disabled={!hydrated || props.pending}
        className={`${siteButton('main')} ml-auto`}
      >
        {props.pending ? 'Enviando…' : last ? 'Enviar solicitud' : 'Continuar'}
        {props.pending ? null : <GoIcon />}
      </button>
    </div>
  );
}

/** Los pasos del formulario: revisar, avanzar, volver y sacudir el panel si falta algo. */
function useQuoteSteps(notice: FormNotice, step: number, onStep: (step: number) => void) {
  const form = useSiteForm('quote');
  const sent = form.send.isSuccess;
  useEffect(() => {
    if (sent) onStep(STEPS.length);
  }, [sent, onStep]);
  const [refused, setRefused] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  const moveTo = (next: number): void => {
    onStep(next);
    // El título del paso recibe el foco, para que el lector de pantalla lo anuncie.
    requestAnimationFrame(() => title.current?.focus());
  };
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!form.check(STEPS[step]?.fields)) setRefused(refused + 1);
    else if (step < LAST) moveTo(step + 1);
    else form.submit(notice);
  };
  return { form, refused, title, moveTo, onSubmit };
}

function QuotePanel(props: {
  readonly notice: FormNotice;
  readonly step: number;
  readonly onStep: (step: number) => void;
}): JSX.Element {
  const { notice, step, onStep } = props;
  const { form, refused, title, moveTo, onSubmit } = useQuoteSteps(notice, step, onStep);
  const { values, problems, set, send } = form;
  if (send.data !== undefined) return <Received receipt={send.data} />;
  return (
    <form noValidate onSubmit={onSubmit} className="relative">
      <Suspense fallback={null}>
        <ServiceFromAddress set={set} />
      </Suspense>
      <h3 ref={title} tabIndex={-1} className="mb-4 text-xl outline-none">
        <span className="sr-only">{`Paso ${String(step + 1)} de ${String(STEPS.length)}: `}</span>
        {STEPS[step]?.title}
      </h3>
      <div key={refused} className={refused === 0 ? undefined : 'site-shake'}>
        <div key={step} className="site-swap flex flex-col gap-4">
          <FormSummary problems={problems} fields={FIELDS} />
          {send.isError ? <FormError error={send.error} /> : null}
          <StepFields step={step} notice={notice} values={values} problems={problems} set={set} />
        </div>
      </div>
      <StepButtons
        step={step}
        pending={send.isPending}
        onBack={() => {
          moveTo(step - 1);
        }}
      />
    </form>
  );
}

function StepList({ step }: { readonly step: number }): JSX.Element {
  return (
    <ol className="mt-7 border-b">
      {STEPS.map(({ name }, index) => {
        const state = index < step ? 'done' : index === step ? 'on' : undefined;
        return (
          <li
            key={name}
            data-state={state}
            aria-current={state === 'on' ? 'step' : undefined}
            className="site-step"
          >
            <span className="site-num">
              {state === 'done' ? <SiteIcon name="check" /> : index + 1}
            </span>
            {name}
            {state === 'done' ? <span className="sr-only"> (listo)</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

export function QuoteSection(): JSX.Element {
  const [step, setStep] = useState(0);
  return (
    <section
      aria-labelledby="cotizar-titulo"
      id="cotizar"
      className="site-section relative overflow-x-clip border-t bg-card"
    >
      <OldAnchors ids={['contacto']} />
      <div className="site-frame grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28">
          <SiteTitle id="cotizar-titulo">
            Cuéntenos qué necesita y le enviamos una propuesta.
          </SiteTitle>
          <p data-enter="text" className="site-lead mt-4">
            Con alcance, plazo y valor. Tres pasos, sin crear cuenta.
          </p>
          <StepList step={step} />
        </div>
        <div className="site-panel">
          <span
            aria-hidden="true"
            className="site-panel-bar"
            style={{ transform: `scaleX(${String(Math.min(step + 1, 3) / STEPS.length)})` }}
          />
          <WithNotice>
            {(notice) => <QuotePanel notice={notice} step={step} onStep={setStep} />}
          </WithNotice>
        </div>
      </div>
    </section>
  );
}
