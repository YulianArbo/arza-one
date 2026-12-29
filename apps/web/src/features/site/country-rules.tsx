'use client';

import { useRef, type JSX, type ReactNode } from 'react';

import { CountryCalendar } from './country-calendar';
import { COLOMBIA, type CountryRules } from './country-data';
import { sectionHref } from './site-content';
import { SiteIcon } from './site-icons';
import { OldAnchors, SiteAction, SiteTitle } from './site-sections';
import { useSideScroll, type SideScroll } from './use-side-scroll';

// «Se ajusta a las reglas de cada país» (vitrina «Retícula viva», 12/2026): plazos, autorizaciones,
// firma y tiempos de respuesta, con Colombia como ejemplo.

interface RuleCard {
  readonly title: string;
  readonly text: string;
  readonly body: ReactNode;
  readonly note: string;
}

/** Titular, fecha y demás datos inventados para el ejemplo. */
const CONSENT_SAMPLE = [
  ['Titular', 'Laura Méndez Rojas'],
  ['Fecha', '23/12/2026 10:41'],
  ['Finalidad', 'Responder la cotización'],
  ['Política', 'Versión vigente, aceptada'],
  ['Canal', 'Formulario del sitio web'],
] as const;

function ConsentSample(): JSX.Element {
  return (
    <dl className="rounded-md border bg-card px-4 text-sm">
      {CONSENT_SAMPLE.map(([name, value]) => (
        <div
          key={name}
          className="flex flex-wrap justify-between gap-x-4 py-2.5 not-first:border-t"
        >
          <dt className="text-muted-foreground">{name}</dt>
          <dd className="site-num text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function SignedSample(): JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 120 148" aria-hidden="true" className="h-40 w-auto">
        <rect x="1" y="1" width="118" height="146" rx="5" className="fill-card stroke-input" />
        <g className="stroke-border" strokeWidth="5" strokeLinecap="round">
          <path d="M16 24h52M16 42h88M16 56h88M16 70h64" />
        </g>
        <path
          d="M18 116c8-20 14-20 12-6s6 8 12-2 8 8 18 2"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="stroke-foreground"
        />
        <circle cx="92" cy="110" r="15" className="fill-(--site-ok-soft) stroke-success" />
        <path
          d="M85 110.5l5 5 9-10"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-success"
        />
      </svg>
      <SiteAction href={sectionHref('verificar')} kind="soft">
        Verificar un documento
      </SiteAction>
    </div>
  );
}

function TermBars({ terms }: Pick<CountryRules, 'terms'>): JSX.Element {
  const longest = Math.max(...terms.map((term) => term.days));
  return (
    <dl className="flex flex-col gap-4">
      {terms.map((term) => (
        <div key={term.label} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
          <dt>{term.label}</dt>
          <dd className="site-num text-foreground">{term.days} días</dd>
          <span aria-hidden="true" className="col-span-2 h-2.5 bg-(--site-plane)">
            <span
              className="block h-full origin-left bg-(--site-accent)"
              style={{ transform: `scaleX(${String(term.days / longest)})` }}
            />
          </span>
        </div>
      ))}
    </dl>
  );
}

function cardsOf(rules: CountryRules): readonly RuleCard[] {
  return [
    {
      title: 'Plazos en días hábiles, con los festivos de cada país',
      text: rules.example.text,
      body: <CountryCalendar rules={rules} />,
      note: rules.example.note,
    },
    {
      title: 'Autorizaciones de datos según la ley de cada país',
      text: 'Cada formulario guarda quién autorizó, cuándo, para qué y con qué versión de la política. El titular puede consultar, actualizar o pedir que se borren sus datos.',
      body: <ConsentSample />,
      note: `Datos de ejemplo · ${rules.dataLaw}`,
    },
    {
      title: 'Firma que cualquiera puede comprobar',
      text: 'Cada documento firmado lleva un código. Quien lo reciba lo verifica en el sitio, sin crear cuenta.',
      body: <SignedSample />,
      note: 'Imagen ilustrativa',
    },
    {
      title: 'El plazo legal de cada solicitud',
      text: `ARZA ONE asigna el plazo según el tipo de solicitud y la norma del país, en ${rules.name} la ${rules.requestLaw}, y avisa antes de que venza.`,
      body: <TermBars terms={rules.terms} />,
      note: 'Días hábiles',
    },
  ];
}

const CARDS = cardsOf(COLOMBIA);

function RulesHead({ index }: { readonly index: number }): JSX.Element {
  return (
    <div className="site-frame mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-3xl">
        <SiteTitle id="paises-titulo">Se ajusta a las reglas de cada país.</SiteTitle>
        <p className="site-lead mt-3 max-w-[44em]">
          Festivos, protección de datos y plazos legales vienen configurados por país. Hoy ARZA ONE
          trabaja con las reglas de Colombia y cada país nuevo se agrega con las suyas.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          <li className="site-pill bg-action font-medium text-white">{COLOMBIA.name}</li>
          <li className="site-pill border">Más países en preparación</li>
        </ul>
      </div>
      <p className="site-num text-muted-foreground">
        {index + 1} de {CARDS.length}
      </p>
    </div>
  );
}

function RulesNav({ side }: { readonly side: SideScroll }): JSX.Element {
  return (
    <div className="site-frame site-rules-nav mt-4 flex gap-2">
      <button
        type="button"
        aria-label="Regla anterior"
        disabled={side.index === 0}
        onClick={() => {
          side.go(side.index - 1);
        }}
        className="site-square disabled:opacity-50"
      >
        <SiteIcon name="left" />
      </button>
      <button
        type="button"
        aria-label="Regla siguiente"
        disabled={side.index === CARDS.length - 1}
        onClick={() => {
          side.go(side.index + 1);
        }}
        className="site-square disabled:opacity-50"
      >
        <SiteIcon name="right" />
      </button>
    </div>
  );
}

function RuleItem({ card }: { readonly card: RuleCard }): JSX.Element {
  return (
    <li className="site-rule">
      <h3 className="text-xl leading-tight sm:text-2xl">{card.title}</h3>
      <p className="text-muted-foreground">{card.text}</p>
      <div className="mt-auto">{card.body}</div>
      <p className="site-sample">{card.note}</p>
    </li>
  );
}

export function CountryRulesSection(): JSX.Element {
  const section = useRef<HTMLElement>(null);
  const side = useSideScroll(section);
  return (
    <section
      ref={section}
      aria-labelledby="paises-titulo"
      id="paises"
      data-pinned={side.pinned}
      className="site-rules relative"
    >
      <OldAnchors ids={['colombia']} />
      <div className="site-rules-pin">
        <RulesHead index={side.index} />
        <ul className="site-rules-track">
          {CARDS.map((card) => (
            <RuleItem key={card.title} card={card} />
          ))}
        </ul>
        <RulesNav side={side} />
        <div aria-hidden="true" className="site-frame site-rules-bar mt-7">
          <div className="h-0.5 bg-border">
            <i
              className="block h-full origin-left bg-(--site-accent)"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
