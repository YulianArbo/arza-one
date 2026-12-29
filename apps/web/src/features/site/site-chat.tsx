'use client';

import { SITE_CONTENT_KINDS, siteAnswerSchema, type SiteAnswer } from '@arza/contracts';
import {
  Badge,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@arza/ui';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type JSX } from 'react';

import { ChatInput, ChatLog } from '../../components/floating-chat';
import { useApiClient } from '../../lib/api/api-provider';
import { cssVars } from './css-vars';
import { CONTACT_PATH, SITE_ENTRY_PATHS, sectionHref, siteContentPath } from './site-content';
import { Yu } from './yu';

// Chat público de autogestión (B49, E7; «Retícula viva», 12/2026): responde con lo publicado en el
// sitio y lleva a los formularios de contacto y PQRSF, que conservan su aviso y su verificación.
// Nada se guarda. La ventana es propia de la vitrina y crece desde el botón de YU.

interface Turn {
  readonly id: string;
  readonly question: string;
  readonly answer: SiteAnswer;
}

const GREETING =
  'Hola, soy YU. Le respondo sobre ARZA ONE y los servicios de ARZA TECH. ¿En qué le ayudo?';

const SUGGESTIONS = ['Precios y planes', 'Firma electrónica', 'Cómo cotizar'] as const;

const OPTIONS = [
  { href: SITE_ENTRY_PATHS.faq, label: 'Preguntas frecuentes' },
  { href: CONTACT_PATH, label: 'Contacto' },
  { href: sectionHref('cotizar'), label: 'Cotización' },
  { href: '/pqrsf', label: 'Radicar una PQRSF' },
  { href: '/pqrsf/consulta', label: 'Consultar una PQRSF' },
];

const LINK = 'text-primary underline underline-offset-4';

function Answer(props: { readonly answer: SiteAnswer; readonly onLeave: () => void }): JSX.Element {
  const { text, rehearsal, results } = props.answer;
  if (results.length === 0) {
    return (
      <p className="text-sm">
        No encontré una respuesta publicada. Puede escribirnos con las opciones de abajo.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3 text-sm">
      {text === null ? (
        <p>Esto es lo que encontré en el sitio:</p>
      ) : (
        <>
          <p className="whitespace-pre-wrap">{text}</p>
          <p className="text-xs text-muted-foreground">
            Respuesta redactada con inteligencia artificial a partir del sitio. Puede tener errores:
            revise la fuente.
          </p>
        </>
      )}
      {rehearsal ? <Badge tone="warning">Modo de ensayo</Badge> : null}
      <ul className="flex flex-col gap-2">
        {results.map((result) => (
          <li key={result.id}>
            <Link href={siteContentPath(result)} className={LINK} onClick={props.onLeave}>
              {result.title}
            </Link>
            <p className="text-muted-foreground">
              {result.summary === '' ? SITE_CONTENT_KINDS[result.kind] : result.summary}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Options({ onLeave }: { readonly onLeave: () => void }): JSX.Element {
  return (
    <nav aria-label="Otras opciones">
      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {OPTIONS.map((option) => (
          <li key={option.href}>
            <Link href={option.href} className={LINK} onClick={onLeave}>
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Suggestions(props: {
  readonly disabled: boolean;
  readonly onAsk: (question: string) => void;
}): JSX.Element {
  return (
    <ul aria-label="Preguntas sugeridas" className="flex flex-wrap gap-1.5">
      {SUGGESTIONS.map((question) => (
        <li key={question}>
          <button
            type="button"
            disabled={props.disabled}
            onClick={() => {
              props.onAsk(question);
            }}
            className="min-h-9 cursor-pointer rounded-lg border border-input bg-card px-2.5 text-[0.8125rem] text-foreground hover:border-foreground"
          >
            {question}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Typing(): JSX.Element {
  return (
    <p role="status" className="site-dots">
      <span className="sr-only">YU está buscando la respuesta</span>
      {[0, 1, 2].map((dot) => (
        <i key={dot} aria-hidden="true" style={cssVars({ '--k': dot })} />
      ))}
    </p>
  );
}

function useConversation() {
  const api = useApiClient();
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const [question, setQuestion] = useState('');
  const ask = useMutation({
    mutationFn: (asked: string) =>
      api.post('/v1/public/chat', { body: { question: asked }, schema: siteAnswerSchema }),
    onSuccess: (answer, asked) => {
      setQuestion('');
      setTurns((all) => [...all, { id: String(all.length), question: asked, answer }]);
    },
  });
  return { turns, question, setQuestion, ask };
}

function Conversation(props: {
  readonly conversation: ReturnType<typeof useConversation>;
  readonly onLeave: () => void;
}): JSX.Element {
  const { onLeave } = props;
  const { turns, question, setQuestion, ask } = props.conversation;
  return (
    <>
      <ChatLog
        turns={turns.map((turn) => ({
          ...turn,
          answer: <Answer answer={turn.answer} onLeave={onLeave} />,
        }))}
        empty={GREETING}
      />
      {ask.isPending ? <Typing /> : null}
      {turns.length === 0 ? <Suggestions disabled={ask.isPending} onAsk={ask.mutate} /> : null}
      <Options onLeave={onLeave} />
      <ChatInput
        value={question}
        onChange={setQuestion}
        onAsk={ask.mutate}
        pending={ask.isPending}
        error={ask.error}
        maxLength={300}
      />
    </>
  );
}

export function SiteChat(): JSX.Element {
  const [open, setOpen] = useState(false);
  // Al abrir una página del sitio, la ventana se cierra para no taparla; la conversación sigue.
  const conversation = useConversation();
  return (
    <Dialog modal={false} open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label={open ? 'Cerrar el chat con YU' : 'Abrir el chat con YU'}
        className="site-yu-button"
      >
        <Yu size={40} />
      </DialogTrigger>
      <DialogContent
        className="site-theme site-yu-window"
        bodyClassName="flex flex-col gap-3 p-4"
        onInteractOutside={(event) => {
          event.preventDefault();
        }}
      >
        <div className="flex items-start gap-3 pr-8">
          <Yu size={34} />
          <div>
            <DialogTitle className="text-base">YU</DialogTitle>
            <DialogDescription className="text-xs">
              Respuestas automáticas sobre ARZA ONE y sus servicios. No escriba datos personales.
              Esta conversación no se guarda.
            </DialogDescription>
          </div>
        </div>
        <Conversation
          conversation={conversation}
          onLeave={() => {
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
