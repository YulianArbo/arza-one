import { Badge, Button } from '@arza/ui';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { SiteArt, type SiteArtName } from './site-art';
import { SITE_ENTRY_PATHS, sectionHref, type SiteCampaign } from './site-content';
import { SectionHeading } from './site-sections';

// Campañas, recursos y centro de atención de la vitrina (ajuste de la vitrina, 12/2026). Cada
// acción lleva al formulario o a la página que ya funciona; aquí no se duplica ningún trámite.

/** Campañas aprobadas; sin ninguna, la sección no se muestra. */
export function CampaignsSection(props: {
  readonly campaigns: readonly SiteCampaign[];
}): JSX.Element | null {
  if (props.campaigns.length === 0) return null;
  return (
    <section
      aria-labelledby="campanas-titulo"
      id="campanas"
      className="site-frame flex flex-col gap-8 py-16 sm:py-20"
    >
      <SectionHeading id="campanas-titulo" title="Ofertas y campañas de ARZA TECH" />
      <ul className="grid gap-4 md:grid-cols-3">
        {props.campaigns.map((campaign) => (
          <li key={campaign.title} className="flex flex-col gap-3 rounded-xl border bg-card p-6">
            <Badge tone="info">{campaign.kind}</Badge>
            <h3 className="font-medium">{campaign.title}</h3>
            <p className="flex-1 text-sm text-muted-foreground">{campaign.text}</p>
            <Button asChild variant="outline" className="site-press self-start">
              <Link href={campaign.href}>{campaign.action}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const RESOURCES: readonly { readonly href: string; readonly action: string }[] = [
  { href: SITE_ENTRY_PATHS.project, action: 'Ver proyectos' },
  { href: SITE_ENTRY_PATHS.news, action: 'Ver noticias' },
  { href: SITE_ENTRY_PATHS.faq, action: 'Ver preguntas frecuentes' },
];

/** Recursos: noticias y proyectos publicados, con los enlaces a todo. */
export function ResourcesSection(props: { readonly children: ReactNode }): JSX.Element {
  return (
    <section aria-labelledby="recursos-titulo" id="recursos" className="border-t py-20 sm:py-28">
      <div className="site-frame flex flex-col gap-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading id="recursos-titulo" title="Noticias, proyectos y respuestas">
            <p className="max-w-xl text-lg text-muted-foreground">
              Novedades de ARZA TECH, proyectos que podemos mostrar y respuestas sobre la
              plataforma, la verificación y la atención.
            </p>
          </SectionHeading>
          <ul className="flex flex-wrap gap-2">
            {RESOURCES.map((resource) => (
              <li key={resource.href}>
                <Link
                  href={resource.href}
                  className="site-press inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-medium hover:border-primary"
                >
                  {resource.action}
                  <ArrowRight aria-hidden="true" className="site-arrow size-4 text-primary" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-12">{props.children}</div>
      </div>
    </section>
  );
}

interface CareAction {
  readonly href: string;
  readonly label: string;
}

interface CareTask {
  /** Ancla pública que ya usan otros enlaces (por ejemplo /#verificar). */
  readonly id?: string;
  readonly art: SiteArtName;
  readonly title: string;
  readonly text: string;
  readonly actions: readonly CareAction[];
}

const CARE_TASKS: readonly CareTask[] = [
  {
    art: 'consultoria',
    title: 'Cotizar o escribirnos',
    text: 'Cuéntenos qué necesita. Un consultor le responde con alcance, plazo y valor.',
    actions: [
      { href: sectionHref('cotizar'), label: 'Solicitar cotización' },
      { href: sectionHref('contacto'), label: 'Escribir a ARZA TECH' },
    ],
  },
  {
    id: 'verificar',
    art: 'verificar',
    title: 'Verificar un documento o certificado',
    text: 'Compruebe que un documento firmado electrónicamente en ARZA ONE es el original, con su código de verificación o con el PDF firmado.',
    actions: [{ href: '/verificar', label: 'Verificar un documento' }],
  },
  {
    id: 'pqrsf',
    art: 'buzon',
    title: 'Peticiones, quejas, reclamos, sugerencias y felicitaciones',
    text: 'Radique su PQRSF o consulte su estado con el número de radicado.',
    actions: [
      { href: '/pqrsf', label: 'Radicar una PQRSF' },
      { href: '/pqrsf/consulta', label: 'Consultar una PQRSF' },
    ],
  },
  {
    id: 'datos-personales',
    art: 'datos',
    title: 'Sus datos personales',
    text: 'Conozca, actualice, rectifique o pida suprimir sus datos, y siga su solicitud.',
    actions: [
      { href: '/derechos-del-titular', label: 'Presentar una solicitud de datos' },
      { href: '/derechos-del-titular/consulta', label: 'Consultar una solicitud de datos' },
    ],
  },
  {
    art: 'soporte',
    title: '¿Tiene otra pregunta?',
    text: 'Revise las preguntas frecuentes o pregúntele a YU, el asistente que lo acompaña en la pantalla.',
    actions: [{ href: SITE_ENTRY_PATHS.faq, label: 'Ver preguntas frecuentes' }],
  },
];

function CareItem({ task }: { readonly task: CareTask }): JSX.Element {
  return (
    <li
      id={task.id}
      className="site-tilt site-zoom site-reveal flex flex-col overflow-hidden rounded-2xl border bg-background"
    >
      <div className="relative aspect-video overflow-hidden">
        <SiteArt name={task.art} sizes="(min-width: 80rem) 30vw, (min-width: 48rem) 50vw, 100vw" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-6">
        <h3 className="text-card-title">{task.title}</h3>
        <p className="flex-1 text-muted-foreground">{task.text}</p>
        <ul className="flex flex-col">
          {task.actions.map((action) => (
            <li key={action.href}>
              <Link
                href={action.href}
                className="site-link inline-flex min-h-11 items-center gap-1.5 font-medium text-primary"
              >
                {action.label}
                <ArrowRight aria-hidden="true" className="site-arrow size-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

export function CareSection(): JSX.Element {
  return (
    <section aria-labelledby="atencion-titulo" id="atencion" className="border-y bg-card">
      <div className="site-frame flex flex-col gap-14 py-20 sm:py-28">
        <SectionHeading id="atencion-titulo" title="¿Qué necesita hacer hoy?">
          <p className="max-w-2xl text-lg text-muted-foreground">
            Cotice, verifique un documento, radique una PQRSF o gestione sus datos personales desde
            aquí.
          </p>
        </SectionHeading>
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-6 xl:[&>*]:col-span-2 xl:[&>:nth-last-child(-n+2)]:col-span-3">
          {CARE_TASKS.map((task) => (
            <CareItem key={task.title} task={task} />
          ))}
        </ul>
      </div>
    </section>
  );
}
