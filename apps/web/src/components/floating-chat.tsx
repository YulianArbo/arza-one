'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  TextareaField,
} from '@arza/ui';
import { MessageCircle, Send } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  type SubmitEvent,
} from 'react';

import { FormError } from '../features/access/form-alert';

// Ventana flotante tipo chat (B49, E7): la usan el asistente interno y el chat público del sitio. No
// bloquea la pantalla: la persona puede seguir trabajando con la ventana abierta.

const MIN_QUESTION = 5;

export function FloatingChat(props: {
  readonly title: string;
  readonly description: string;
  readonly labels: { readonly open: string; readonly close: string };
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <Dialog modal={false} open={props.open} onOpenChange={props.onOpenChange}>
      <DialogTrigger asChild>
        <Button
          size="icon"
          className="fixed right-4 bottom-4 z-40 size-12 rounded-full shadow-md"
          aria-label={props.open ? props.labels.close : props.labels.open}
        >
          <MessageCircle aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent
        className="top-auto right-4 bottom-20 left-auto z-40 h-[min(38rem,calc(100dvh-6rem))] translate-x-0 translate-y-0 sm:max-w-md"
        bodyClassName="flex flex-col gap-3 p-4"
        onInteractOutside={(event) => {
          event.preventDefault();
        }}
      >
        <DialogTitle className="pr-8">{props.title}</DialogTitle>
        <DialogDescription className="text-xs">{props.description}</DialogDescription>
        {props.children}
      </DialogContent>
    </Dialog>
  );
}

interface ChatTurn {
  readonly id: string;
  readonly question: string;
  readonly answer: ReactNode;
}

/** La conversación; al llegar una respuesta muestra su comienzo. */
export function ChatLog(props: {
  readonly turns: readonly ChatTurn[];
  readonly empty: string;
}): JSX.Element {
  const { turns } = props;
  const last = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const log = last.current?.closest('[role=log]');
    if (log !== undefined && log !== null) log.scrollTop = last.current?.offsetTop ?? 0;
  }, [turns.length]);
  return (
    <div role="log" aria-label="Conversación" className="relative min-h-0 flex-1 overflow-y-auto">
      {turns.length === 0 ? <p className="text-sm text-muted-foreground">{props.empty}</p> : null}
      <ul className="flex flex-col gap-4">
        {turns.map((turn, index) => (
          <li
            key={turn.id}
            ref={index === turns.length - 1 ? last : null}
            className="flex flex-col gap-2"
          >
            <p className="ml-8 self-end rounded-lg bg-muted px-3 py-2 text-sm break-words whitespace-pre-wrap">
              <span className="sr-only">Usted preguntó: </span>
              {turn.question}
            </p>
            {turn.answer}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Intro envía, como en cualquier chat; con Mayúsculas agrega una línea. */
function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>): void {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
  event.preventDefault();
  if (!event.currentTarget.readOnly) event.currentTarget.form?.requestSubmit();
}

/** El campo para preguntar. Quien lo usa borra el texto cuando llega la respuesta. */
export function ChatInput(props: {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onAsk: (question: string) => void;
  readonly pending: boolean;
  readonly error: unknown;
  readonly maxLength: number;
}): JSX.Element {
  const [short, setShort] = useState(false);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const question = props.value.trim();
    setShort(question.length < MIN_QUESTION);
    if (question.length >= MIN_QUESTION) props.onAsk(question);
  };
  return (
    <form className="flex flex-col gap-2" onSubmit={submit} noValidate>
      {props.error === null ? null : <FormError error={props.error} />}
      <TextareaField
        id="chat-pregunta"
        label="Escriba su pregunta"
        rows={2}
        value={props.value}
        maxLength={props.maxLength}
        readOnly={props.pending}
        error={short ? 'Escriba una pregunta de al menos cinco letras.' : null}
        onKeyDown={sendOnEnter}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
      <Button type="submit" disabled={props.pending} className="self-end">
        <Send aria-hidden="true" /> {props.pending ? 'Buscando…' : 'Enviar'}
      </Button>
    </form>
  );
}
