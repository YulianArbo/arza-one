import { Badge, Button } from '@arza/ui';
import {
  CircleQuestionMark,
  FileSearch,
  FileText,
  FolderKanban,
  Megaphone,
  MessagesSquare,
  Scale,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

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
      <SectionHeading
        id="campanas-titulo"
        eyebrow="Ofertas y campañas"
        title="Lo nuevo de ARZA TECH"
      />
      <ul className="grid gap-4 md:grid-cols-3">
        {props.campaigns.map((campaign) => (
          <li key={campaign.title} className="flex flex-col gap-3 rounded-xl border bg-card p-6">
            <Badge tone="info">{campaign.kind}</Badge>
            <h3 className="font-medium">{campaign.title}</h3>
            <p className="flex-1 text-sm text-muted-foreground">{campaign.text}</p>
            <Button asChild variant="outline" className="self-start">
              <Link href={campaign.href}>{campaign.action}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const RESOURCES: readonly {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly text: string;
  readonly href: string;
  readonly action: string;
}[] = [
  {
    icon: FolderKanban,
    title: 'Proyectos',
    text: 'Casos que nuestros clientes autorizaron publicar.',
    href: SITE_ENTRY_PATHS.project,
    action: 'Ver proyectos',
  },
  {
    icon: Megaphone,
    title: 'Noticias',
    text: 'Novedades, eventos y publicaciones de ARZA TECH.',
    href: SITE_ENTRY_PATHS.news,
    action: 'Ver noticias',
  },
  {
    icon: CircleQuestionMark,
    title: 'Preguntas frecuentes',
    text: 'Respuestas sobre la plataforma, la verificación y la atención.',
    href: SITE_ENTRY_PATHS.faq,
    action: 'Ver preguntas frecuentes',
  },
];

export function ResourcesSection(): JSX.Element {
  return (
    <section
      aria-labelledby="recursos-titulo"
      id="recursos"
      className="site-frame flex flex-col gap-8 pt-16 sm:pt-20"
    >
      <SectionHeading
        id="recursos-titulo"
        eyebrow="Recursos"
        title="Proyectos, noticias y respuestas"
      />
      <ul className="grid gap-4 md:grid-cols-3">
        {RESOURCES.map((resource) => (
          <li key={resource.title} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
            <resource.icon aria-hidden="true" className="size-5 text-primary" />
            <h3 className="font-medium">{resource.title}</h3>
            <p className="flex-1 text-sm text-muted-foreground">{resource.text}</p>
            <Link
              href={resource.href}
              className="inline-flex min-h-11 items-center self-start text-sm font-medium text-primary hover:underline"
            >
              {resource.action}
            </Link>
          </li>
        ))}
      </ul>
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
  readonly icon: LucideIcon;
  readonly title: string;
  readonly text: string;
  readonly actions: readonly CareAction[];
}

const CARE_TASKS: readonly CareTask[] = [
  {
    icon: FileText,
    title: 'Cotizar o escribirnos',
    text: 'Cuéntenos qué necesita. Un consultor le responde con alcance, plazo y valor.',
    actions: [
      { href: sectionHref('cotizar'), label: 'Solicitar cotización' },
      { href: sectionHref('contacto'), label: 'Escribir a ARZA TECH' },
    ],
  },
  {
    id: 'verificar',
    icon: FileSearch,
    title: 'Verificar un documento o certificado',
    text: 'Compruebe que un documento firmado electrónicamente en ARZA ONE es el original, con su código de verificación o con el PDF firmado.',
    actions: [{ href: '/verificar', label: 'Verificar un documento' }],
  },
  {
    id: 'pqrsf',
    icon: MessagesSquare,
    title: 'Peticiones, quejas, reclamos, sugerencias y felicitaciones',
    text: 'Radique su PQRSF o consulte su estado con el número de radicado.',
    actions: [
      { href: '/pqrsf', label: 'Radicar una PQRSF' },
      { href: '/pqrsf/consulta', label: 'Consultar una PQRSF' },
    ],
  },
  {
    id: 'datos-personales',
    icon: Scale,
    title: 'Sus datos personales',
    text: 'Conozca, actualice, rectifique o pida suprimir sus datos, y siga su solicitud.',
    actions: [
      { href: '/derechos-del-titular', label: 'Presentar una solicitud de datos' },
      { href: '/derechos-del-titular/consulta', label: 'Consultar una solicitud de datos' },
    ],
  },
  {
    icon: CircleQuestionMark,
    title: '¿Tiene otra pregunta?',
    text: 'Revise las preguntas frecuentes o use el botón «Ayuda» en la esquina de la pantalla.',
    actions: [{ href: SITE_ENTRY_PATHS.faq, label: 'Ver preguntas frecuentes' }],
  },
];

function CareCard({ task }: { readonly task: CareTask }): JSX.Element {
  const Icon = task.icon;
  return (
    <li id={task.id} className="flex flex-col gap-3 rounded-xl border bg-card p-6">
      <Icon aria-hidden="true" className="size-5 text-primary" />
      <h3 className="text-lg font-semibold">{task.title}</h3>
      <p className="flex-1 text-sm text-muted-foreground">{task.text}</p>
      <div className="flex flex-wrap gap-2">
        {task.actions.map((action) => (
          <Button
            key={action.href}
            asChild
            variant="outline"
            className="h-auto min-h-11 py-2 text-left whitespace-normal"
          >
            <Link href={action.href}>{action.label}</Link>
          </Button>
        ))}
      </div>
    </li>
  );
}

export function CareSection(): JSX.Element {
  return (
    <section aria-labelledby="atencion-titulo" id="atencion" className="border-y bg-muted/40">
      <div className="site-frame flex flex-col gap-8 py-16 sm:py-20">
        <SectionHeading
          id="atencion-titulo"
          eyebrow="Centro de atención"
          title="¿Qué necesita hacer hoy?"
        />
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CARE_TASKS.map((task) => (
            <CareCard key={task.title} task={task} />
          ))}
        </ul>
      </div>
    </section>
  );
}
