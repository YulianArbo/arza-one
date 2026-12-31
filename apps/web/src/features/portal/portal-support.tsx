'use client';

import {
  KB_CATEGORIES,
  PQRSF_TYPES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  type PortalPqrsf,
  type PortalTicketSummary,
} from '@arza/contracts';
import { EmptyState, FactList, FormField, SectionTabs } from '@arza/ui';
import { BookOpen, LifeBuoy, MessageSquareWarning } from 'lucide-react';
import { useState, type JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { Fact, OpenCard, PQRSF_STATUSES, StatusBadge, TICKET_STATUSES } from './portal-bits';
import { usePortalArticles, usePortalPqrsf, usePortalTickets } from './portal-queries';
import { PORTAL_PATHS } from './portal-sections';
import { NewPqrsf, NewTicket } from './portal-support-forms';

// Soporte en el portal (B30): sus solicitudes, sus PQRSF y los artículos de ayuda para clientes.
// Pedir soporte y radicar una PQRSF se hace en un diálogo; la API los registra a su nombre.

function TicketCard({ ticket }: { readonly ticket: PortalTicketSummary }): JSX.Element {
  return (
    <OpenCard href={PORTAL_PATHS.ticket(ticket.id)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-heading font-semibold">
          {ticket.subject}
          <span className="block text-sm font-normal text-muted-foreground">{ticket.code}</span>
        </h2>
        <StatusBadge status={ticket.status} labels={TICKET_STATUSES} />
      </div>
      <Fact label="Categoría">{TICKET_CATEGORIES[ticket.category]}</Fact>
      <Fact label="Prioridad">{TICKET_PRIORITIES[ticket.priority]}</Fact>
      {ticket.requester === null ? null : <Fact label="Pidió">{ticket.requester}</Fact>}
      <Fact label="Actualizado">{formatDateTime(ticket.updated_at)}</Fact>
    </OpenCard>
  );
}

function Tickets(props: { readonly tickets: ReturnType<typeof usePortalTickets> }): JSX.Element {
  return (
    <QueryState query={props.tickets} loadingLabel="Cargando sus solicitudes">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            icon={<LifeBuoy />}
            title="Sin solicitudes de soporte"
            description="Cuando necesite ayuda, pídala con el botón «Pedir soporte»."
          />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2" aria-label="Solicitudes de soporte">
            {data.data.map((ticket) => (
              <li key={ticket.id}>
                <TicketCard ticket={ticket} />
              </li>
            ))}
          </ul>
        )
      }
    </QueryState>
  );
}

function pqrsfRow(pqrsf: PortalPqrsf): HrRow {
  return {
    code: pqrsf.code,
    title: pqrsf.subject,
    detail: PQRSF_TYPES[pqrsf.type],
    status: <StatusBadge status={pqrsf.status} labels={PQRSF_STATUSES} />,
    content: (
      <>
        <FactList facts={[{ label: 'Respuesta a más tardar', value: formatDate(pqrsf.due_on) }]} />
        {pqrsf.response === null ? null : (
          <p className="rounded-xl bg-muted p-3 text-sm whitespace-pre-wrap">{pqrsf.response}</p>
        )}
      </>
    ),
  };
}

function PqrsfList(props: { readonly list: ReturnType<typeof usePortalPqrsf> }): JSX.Element {
  return (
    <QueryState query={props.list} loadingLabel="Cargando sus PQRSF">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            icon={<MessageSquareWarning />}
            title="No ha radicado PQRSF"
            description="Si tiene una petición, queja, reclamo, sugerencia o felicitación, radíquela aquí."
          />
        ) : (
          <HrRows
            label="Sus PQRSF"
            items={data.data}
            empty=""
            keyOf={(pqrsf) => pqrsf.id}
            rowOf={pqrsfRow}
          />
        )
      }
    </QueryState>
  );
}

function ArticleList(props: {
  readonly articles: NonNullable<ReturnType<typeof usePortalArticles>['data']>['data'];
}): JSX.Element {
  const { articles } = props;
  if (articles.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen />}
        title="No encontramos artículos"
        description="Pruebe con otras palabras o pida soporte."
      />
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2" aria-label="Artículos de ayuda">
      {articles.map((article) => (
        <li key={article.id}>
          <OpenCard href={PORTAL_PATHS.article(article.id)}>
            <h2 className="font-heading font-semibold">{article.title}</h2>
            <p className="text-sm text-muted-foreground">{article.summary}</p>
            <Fact label="Tema">{KB_CATEGORIES[article.category]}</Fact>
          </OpenCard>
        </li>
      ))}
    </ul>
  );
}

function Articles(props: {
  readonly search: string;
  readonly onSearch: (search: string) => void;
  readonly articles: ReturnType<typeof usePortalArticles>;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <FormField
        id="ayuda-buscar"
        label="Buscar en la ayuda"
        required={false}
        type="search"
        value={props.search}
        onChange={(event) => {
          props.onSearch(event.target.value);
        }}
      />
      <QueryState query={props.articles} loadingLabel="Cargando la ayuda">
        {({ data }) => <ArticleList articles={data} />}
      </QueryState>
    </div>
  );
}

/** Las consultas viven aquí, no en cada pestaña: cambiar de pestaña no las repite ni borra la búsqueda. */
function SupportTabs({ canCreate }: { readonly canCreate: boolean }): JSX.Element {
  const [search, setSearch] = useState('');
  const tickets = usePortalTickets();
  const pqrsf = usePortalPqrsf();
  const articles = usePortalArticles(search);
  return (
    <SectionTabs
      label="Partes de Soporte"
      tabs={[
        { id: 'solicitudes', label: 'Solicitudes', content: () => <Tickets tickets={tickets} /> },
        {
          id: 'pqrsf',
          label: 'PQRSF',
          content: () => (
            <HrBlock
              id="pqrsf"
              title="Peticiones, quejas, reclamos, sugerencias y felicitaciones"
              action={canCreate ? <NewPqrsf /> : undefined}
            >
              <PqrsfList list={pqrsf} />
            </HrBlock>
          ),
        },
        {
          id: 'ayuda',
          label: 'Ayuda',
          content: () => <Articles search={search} onSearch={setSearch} articles={articles} />,
        },
      ]}
    />
  );
}

export function PortalSupportPage(): JSX.Element {
  const permissions = usePermissions();
  const canCreate = permissions.can('portal.ticket.create');
  return (
    <>
      <PageHeader
        title="Soporte"
        description="Sus solicitudes, sus PQRSF y artículos de ayuda."
        action={canCreate ? <NewTicket /> : undefined}
      />
      <SupportTabs canCreate={canCreate} />
    </>
  );
}
