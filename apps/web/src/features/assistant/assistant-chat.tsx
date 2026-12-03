'use client';

import type { AiAnswer } from '@arza/contracts';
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
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type JSX, type KeyboardEvent, type SubmitEvent } from 'react';

import { FormError } from '../access/form-alert';
import { AnswerCard } from './assistant-answer';
import { useAsk, useAssistantStatus } from './assistant-queries';
import { ASSISTANT_PATHS, MIN_QUESTION, SHORT_QUESTION } from './labels';

// Asistente flotante (B49, E7): las preguntas de B47 en una ventana tipo chat que acompaña a la
// persona de una pantalla a otra. La conversación vive solo en la memoria de la página (decisión 15
// de B49): se borra al recargar o al cerrar sesión. Cada pregunta se responde por separado.

interface Turn {
  readonly question: string;
  readonly answer: AiAnswer;
}

interface Conversation {
  readonly turns: readonly Turn[];
  readonly add: (answer: AiAnswer, question: string) => void;
  readonly clear: () => void;
}

function useConversation(): Conversation {
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  return {
    turns,
    add: (answer, question) => {
      setTurns((current) => [...current, { question, answer }]);
    },
    clear: () => {
      setTurns([]);
    },
  };
}

/** Intro envía, como en cualquier chat; con Mayúsculas agrega una línea. */
function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>): void {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
  event.preventDefault();
  if (!event.currentTarget.readOnly) event.currentTarget.form?.requestSubmit();
}

function Turns({ turns }: { readonly turns: readonly Turn[] }): JSX.Element {
  const last = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const list = last.current?.parentElement?.parentElement;
    if (list !== undefined && list !== null) list.scrollTop = last.current?.offsetTop ?? 0;
  }, [turns.length]);
  return (
    <div role="log" aria-label="Conversación" className="relative min-h-0 flex-1 overflow-y-auto">
      {turns.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Pregunte por un procedimiento, una política o un formato. El asistente solo usa los
          documentos que usted puede abrir.
        </p>
      ) : null}
      <ul className="flex flex-col gap-4">
        {turns.map((turn, index) => (
          <li
            key={turn.answer.request_id}
            ref={index === turns.length - 1 ? last : null}
            className="flex flex-col gap-2"
          >
            <p className="ml-8 self-end rounded-lg bg-muted px-3 py-2 text-sm break-words whitespace-pre-wrap">
              <span className="sr-only">Usted preguntó: </span>
              {turn.question}
            </p>
            <AnswerCard answer={turn.answer} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChatForm({ onAnswer }: { readonly onAnswer: Conversation['add'] }): JSX.Element {
  const [question, setQuestion] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const ask = useAsk((answer, asked) => {
    setQuestion('');
    onAnswer(answer, asked);
  });
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const text = question.trim();
    const short = text.length < MIN_QUESTION;
    setProblem(short ? SHORT_QUESTION : null);
    if (!short) ask.execute(text);
  };
  return (
    <form className="flex flex-col gap-2" onSubmit={submit} noValidate>
      {ask.error === null ? null : <FormError error={ask.error} />}
      <TextareaField
        id="chat-pregunta"
        label="Escriba su pregunta"
        rows={2}
        value={question}
        maxLength={500}
        readOnly={ask.pending}
        error={problem}
        onKeyDown={sendOnEnter}
        onChange={(event) => {
          setQuestion(event.target.value);
        }}
      />
      <Button type="submit" disabled={ask.pending} className="self-end">
        <Send aria-hidden="true" /> {ask.pending ? 'Buscando…' : 'Enviar'}
      </Button>
      {ask.dialog}
    </form>
  );
}

function ChatWindow({ conversation }: { readonly conversation: Conversation }): JSX.Element {
  return (
    <DialogContent
      className="top-auto right-4 bottom-20 left-auto z-40 flex h-[min(38rem,calc(100dvh-6rem))] translate-x-0 translate-y-0 flex-col gap-3 p-4 sm:max-w-md"
      onInteractOutside={(event) => {
        // La ventana acompaña el trabajo: usar la pantalla no la cierra.
        event.preventDefault();
      }}
    >
      <DialogTitle className="pr-8">Asistente</DialogTitle>
      <DialogDescription className="text-xs">
        El asistente propone; usted decide. Esta conversación no se guarda.
      </DialogDescription>
      <Turns turns={conversation.turns} />
      {conversation.turns.length === 0 ? null : (
        <Button variant="ghost" size="sm" className="self-start" onClick={conversation.clear}>
          Borrar la conversación
        </Button>
      )}
      <ChatForm onAnswer={conversation.add} />
    </DialogContent>
  );
}

/** Botón flotante; solo aparece si la persona puede preguntar, y no sobre la página del asistente. */
export function AssistantChat(): JSX.Element | null {
  const pathname = usePathname();
  const status = useAssistantStatus();
  const conversation = useConversation();
  const [open, setOpen] = useState(false);
  const available = status.data?.enabled_use_cases.includes('doc_search') === true;
  if (!available || pathname === ASSISTANT_PATHS.home) return null;
  return (
    <Dialog modal={false} open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="icon"
          className="fixed right-4 bottom-4 z-40 size-12 rounded-full shadow-md"
          aria-label={open ? 'Cerrar el asistente' : 'Abrir el asistente'}
        >
          <MessageCircle aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <ChatWindow conversation={conversation} />
    </Dialog>
  );
}
