'use client';

import {
  KB_CATEGORIES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  type PortalTicketDetail,
  type PortalTicketMessage,
  type TicketStatus,
} from '@arza/contracts';
import {
  Alert,
  AlertDescription,
  Badge,
  Card,
  CardContent,
  ChangeMark,
  cn,
  FactList,
  HighlightCard,
  TextareaField,
} from '@arza/ui';
import { useState, type JSX, type SubmitEvent } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RecordPath, RecordState } from '../../components/record-parts';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { QueryState } from '../administration/query-state';
import { StatusBadge, TICKET_STATUSES } from './portal-bits';
import { usePortalAction, usePortalArticle, usePortalTicket } from './portal-queries';

// Una solicitud de soporte en el portal (B30, decisión 7): la conversación pública con el equipo
// (nunca sus notas internas) y la respuesta del cliente, que reanuda el reloj si esperaba por usted.

const PATH: readonly TicketStatus[] = ['new', 'assigned', 'in_progress', 'resolved', 'closed'];

/** El equipo a la izquierda con fondo suave; la persona y su empresa, a la derecha. */
function MessageItem({ message }: { readonly message: PortalTicketMessage }): JSX.Element {
  return (
    <li
      className={cn(
        'max-w-[90%] min-w-0 rounded-xl border p-4 sm:max-w-[75%]',
        message.from_client ? 'self-end' : 'self-start bg-muted',
      )}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge tone={message.from_client ? 'info' : 'neutral'}>
          {message.from_client ? 'Usted o su empresa' : 'Soporte'}
        </Badge>
        <span>{message.author}</span>
        <span>· {formatDateTime(message.created_at)}</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{message.body}</p>
    </li>
  );
}

/** La franja pasa una vez cuando llega un mensaje: el que la persona acaba de enviar o uno del equipo. */
function Messages(props: { readonly messages: readonly PortalTicketMessage[] }): JSX.Element {
  return (
    <ChangeMark value={props.messages.length}>
      {props.messages.length === 0 ? (
        <p className="text-muted-foreground">Aún no hay mensajes del equipo de soporte.</p>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Conversación">
          {props.messages.map((message) => (
            <MessageItem key={message.id} message={message} />
          ))}
        </ol>
      )}
    </ChangeMark>
  );
}

function useReply(ticketId: string, onSent: () => void) {
  const api = useApiClient();
  return usePortalAction<string>(async (body, csrfToken) => {
    await api.post(`/v1/portal/tickets/${ticketId}/messages`, { body: { body }, csrfToken });
  }, onSent);
}

function Reply({ ticket }: { readonly ticket: PortalTicketDetail }): JSX.Element {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const send = useReply(ticket.id, () => {
    setText('');
  });
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const message = text.trim();
    setProblem(message === '' ? 'Escriba el mensaje.' : null);
    if (message !== '') send.execute(message);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      <TextareaField
        id="respuesta-cliente"
        label="Su respuesta"
        value={text}
        error={problem}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      {send.error === null ? null : <FormError error={send.error} />}
      <SubmitButton
        label="Enviar respuesta"
        pendingLabel="Enviando…"
        pending={send.pending}
        failed={send.error !== null}
        className="self-start"
      />
      {send.dialog}
    </form>
  );
}

function TicketFacts({ ticket }: { readonly ticket: PortalTicketDetail }): JSX.Element {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-6">
        <FactList
          facts={[
            { label: 'Tipo', value: TICKET_CATEGORIES[ticket.category] },
            { label: 'Urgencia', value: TICKET_PRIORITIES[ticket.priority] },
            ...(ticket.project === null ? [] : [{ label: 'Proyecto', value: ticket.project }]),
          ]}
        />
        <p className="max-w-[90ch] whitespace-pre-wrap wrap-anywhere">{ticket.description}</p>
        {ticket.resolution === null ? null : (
          <p className="rounded-xl bg-muted p-4">Solución: {ticket.resolution}</p>
        )}
      </CardContent>
    </Card>
  );
}

function TicketView({ ticket }: { readonly ticket: PortalTicketDetail }): JSX.Element {
  return (
    <>
      <PageHeader
        title={ticket.subject}
        description={ticket.code}
        status={<StatusBadge status={ticket.status} labels={TICKET_STATUSES} />}
      />
      <RecordState>
        {ticket.status === 'waiting_customer' ? (
          <Alert tone="warning">
            <AlertDescription>Esta solicitud espera su respuesta.</AlertDescription>
          </Alert>
        ) : null}
        <RecordPath
          path={PATH}
          labels={TICKET_STATUSES}
          status={ticket.status}
          countsAs={{ waiting_customer: 'in_progress' }}
        />
      </RecordState>
      <TicketFacts ticket={ticket} />
      <HighlightCard title="Conversación">
        <Messages messages={ticket.messages} />
        {ticket.can_reply ? <Reply ticket={ticket} /> : null}
      </HighlightCard>
    </>
  );
}

export function PortalTicketPage({ id }: { readonly id: string }): JSX.Element {
  const ticket = usePortalTicket(id);
  return (
    <QueryState query={ticket} loadingLabel="Cargando la solicitud">
      {(data) => <TicketView ticket={data} />}
    </QueryState>
  );
}

export function PortalArticlePage({ id }: { readonly id: string }): JSX.Element {
  const article = usePortalArticle(id);
  return (
    <QueryState query={article} loadingLabel="Cargando el artículo">
      {(data) => (
        <>
          <PageHeader title={data.title} description={KB_CATEGORIES[data.category]} />
          <Card>
            <CardContent className="p-6">
              <p className="max-w-[90ch] whitespace-pre-wrap wrap-anywhere">{data.body}</p>
            </CardContent>
          </Card>
        </>
      )}
    </QueryState>
  );
}
