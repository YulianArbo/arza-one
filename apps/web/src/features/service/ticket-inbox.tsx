'use client';

import {
  ticketPrioritySchema,
  ticketViewSchema,
  type TicketSummary,
  type TicketView,
} from '@arza/contracts';
import {
  Badge,
  Button,
  EmptyState,
  FactList,
  FormField,
  Pager,
  SelectField,
  useCursorTrail,
} from '@arza/ui';
import { Headset } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX, type ReactNode, type SubmitEvent } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { optionsOf } from '../crm/labels';
import { HrBlock, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import {
  CLOCK_STATES,
  CLOCK_TONES,
  PRIORITY_TONES,
  SERVICE_PATHS,
  TICKET_PRIORITIES,
  TICKET_STATUS_TONES,
  TICKET_STATUSES,
  TICKET_VIEWS,
} from './labels';
import { useTickets } from './queries';
import { ServiceOverview } from './service-overview';

// Bandeja de tiquetes (B28, numeral 16.4, patrón de listado): por vista (míos, sin asignar, por
// vencer, vencidos, en espera), lo que vence primero arriba, con el reloj de cada uno. Quien solo
// ve lo propio ve sus solicitudes.

const VIEW_OPTIONS = ticketViewSchema.options.map((view) => ({
  value: view,
  label: TICKET_VIEWS[view],
}));
const PRIORITY_OPTIONS = optionsOf(ticketPrioritySchema.options, TICKET_PRIORITIES, 'Todas');

interface Filters {
  readonly view: TicketView;
  readonly q: string;
  readonly priority: string;
}

const START: Filters = { view: 'all', q: '', priority: '' };

function TicketBadge({ ticket }: { readonly ticket: TicketSummary }): JSX.Element {
  return <Badge tone={TICKET_STATUS_TONES[ticket.status]}>{TICKET_STATUSES[ticket.status]}</Badge>;
}

function PriorityBadge({ ticket }: { readonly ticket: TicketSummary }): JSX.Element {
  return <Badge tone={PRIORITY_TONES[ticket.priority]}>{TICKET_PRIORITIES[ticket.priority]}</Badge>;
}

function ClockCell({ ticket }: { readonly ticket: TicketSummary }): JSX.Element {
  return (
    <div>
      <Badge tone={CLOCK_TONES[ticket.clock]}>{CLOCK_STATES[ticket.clock]}</Badge>
      {ticket.in_warranty ? <p className="text-xs">En garantía</p> : null}
    </div>
  );
}

function ticketTexts(ticket: TicketSummary) {
  return {
    client: ticket.party?.name ?? ticket.requester?.name ?? 'Interno',
    assignee: ticket.assignee?.name ?? 'Sin asignar',
    due: ticket.resolution_due_at === null ? '—' : formatDateTime(ticket.resolution_due_at),
  };
}

function ticketCells(ticket: TicketSummary): readonly ReactNode[] {
  const { client, assignee, due } = ticketTexts(ticket);
  return [
    <div key="tiquete">
      <Link
        href={SERVICE_PATHS.ticket(ticket.id)}
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        {ticket.code}
      </Link>
      <p className="text-xs text-muted-foreground">{ticket.subject}</p>
    </div>,
    client,
    <PriorityBadge key="prioridad" ticket={ticket} />,
    assignee,
    due,
    <ClockCell key="reloj" ticket={ticket} />,
    <TicketBadge key="estado" ticket={ticket} />,
  ];
}

/** El mismo tiquete en el celular. */
function ticketRow(ticket: TicketSummary): HrRow {
  const { client, assignee, due } = ticketTexts(ticket);
  return {
    code: ticket.code,
    title: ticket.subject,
    detail: client,
    status: <TicketBadge ticket={ticket} />,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Prioridad', value: <PriorityBadge ticket={ticket} /> },
            { label: 'Responsable', value: assignee },
            { label: 'Vence', value: due },
            { label: 'Reloj', value: <ClockCell ticket={ticket} /> },
          ]}
        />
        <RowActions>
          <OpenRecord href={SERVICE_PATHS.ticket(ticket.id)} label="Abrir el tiquete" />
        </RowActions>
      </>
    ),
  };
}

function SearchForm({ onApply }: { readonly onApply: (filters: Filters) => void }): JSX.Element {
  const [values, setValues] = useState(START);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApply(values);
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-[12rem_1fr_10rem_auto] sm:items-end"
    >
      <FilterFields values={values} onChange={setValues} />
      <Button type="submit" variant="outline">
        Ver
      </Button>
    </form>
  );
}

function FilterFields(props: {
  readonly values: Filters;
  readonly onChange: (values: Filters) => void;
}): JSX.Element {
  const { values } = props;
  const setValues = props.onChange;
  return (
    <>
      <SelectField
        id="tiquetes-vista"
        label="Vista"
        required={false}
        options={VIEW_OPTIONS}
        value={values.view}
        onChange={(event) => {
          setValues({ ...values, view: ticketViewSchema.parse(event.target.value) });
        }}
      />
      <FormField
        id="tiquetes-buscar"
        label="Buscar por código o asunto"
        required={false}
        value={values.q}
        onChange={(event) => {
          setValues({ ...values, q: event.target.value });
        }}
      />
      <SelectField
        id="tiquetes-prioridad"
        label="Prioridad"
        required={false}
        options={PRIORITY_OPTIONS}
        value={values.priority}
        onChange={(event) => {
          setValues({ ...values, priority: event.target.value });
        }}
      />
    </>
  );
}

const HEADERS = ['Tiquete', 'Cliente', 'Prioridad', 'Responsable', 'Vence', 'Reloj', 'Estado'];

function Results({ filters }: { readonly filters: Filters }): JSX.Element {
  const trail = useCursorTrail();
  const page = useTickets({ ...filters, cursor: trail.cursor, limit: '25' });
  return (
    <QueryState query={page} loadingLabel="Cargando los tiquetes">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            icon={<Headset />}
            title="No hay tiquetes en esta vista"
            description="Cambie la vista o la búsqueda. Los tiquetes nuevos aparecen aquí."
          />
        ) : (
          <>
            <RecordTable
              label={`Tiquetes: ${TICKET_VIEWS[filters.view]}`}
              headers={HEADERS}
              items={data.data}
              keyOf={(ticket) => ticket.id}
              cellsOf={ticketCells}
              rowOf={ticketRow}
            />
            <Pager page={data} {...trail.pager} />
          </>
        )
      }
    </QueryState>
  );
}

export function TicketInbox(): JSX.Element {
  const { can } = usePermissions();
  const [filters, setFilters] = useState(START);
  const create = can('service.ticket.create') ? (
    <Button asChild>
      <Link href={SERVICE_PATHS.create}>Nuevo tiquete</Link>
    </Button>
  ) : null;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Mesa de ayuda"
        description="Tiquetes de soporte con su acuerdo de tiempo. El reloj se pausa mientras se espera al cliente."
      />
      {can('service.ticket.read') ? <ServiceOverview /> : null}
      <HrBlock id="tiquetes" title="Todos los tiquetes">
        <ListToolbar action={create}>
          <SearchForm onApply={setFilters} />
        </ListToolbar>
        <Results key={`${filters.view}|${filters.q}|${filters.priority}`} filters={filters} />
      </HrBlock>
    </div>
  );
}
