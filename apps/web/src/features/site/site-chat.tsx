'use client';

import { SITE_CONTENT_KINDS, siteAnswerSchema, type SiteAnswer } from '@arza/contracts';
import { Badge } from '@arza/ui';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type JSX } from 'react';

import { ChatInput, ChatLog, FloatingChat } from '../../components/floating-chat';
import { useApiClient } from '../../lib/api/api-provider';
import { SITE_ENTRY_PATHS, siteContentPath } from './site-content';
import { Yu } from './yu';

// Chat público de autogestión (B49, E7): responde con lo publicado en el sitio y lleva a los
// formularios de contacto y PQRSF, que conservan su aviso y su verificación. Nada se guarda.

interface Turn {
  readonly id: string;
  readonly question: string;
  readonly answer: SiteAnswer;
}

const OPTIONS = [
  { href: SITE_ENTRY_PATHS.faq, label: 'Preguntas frecuentes' },
  { href: '/#contacto', label: 'Contacto' },
  { href: '/#cotizar', label: 'Cotización' },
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

function useSiteQuestion(onAnswer: (answer: SiteAnswer, question: string) => void) {
  const api = useApiClient();
  return useMutation({
    mutationFn: (question: string) =>
      api.post('/v1/public/chat', { body: { question }, schema: siteAnswerSchema }),
    onSuccess: onAnswer,
  });
}

export function SiteChat(): JSX.Element {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const [question, setQuestion] = useState('');
  const ask = useSiteQuestion((answer, asked) => {
    setQuestion('');
    setTurns((all) => [...all, { id: String(all.length), question: asked, answer }]);
  });
  // Al abrir una página del sitio, la ventana se cierra para no taparla; la conversación sigue.
  const leave = (): void => {
    setOpen(false);
  };
  return (
    <FloatingChat
      title="Soy YU. ¿En qué le ayudo?"
      description="Asistente automático de ARZA TECH. No escriba datos personales. Esta conversación no se guarda."
      labels={{ open: 'Hablar con YU, el asistente', close: 'Cerrar el chat con YU' }}
      face={<Yu view="face" className="size-full" />}
      open={open}
      onOpenChange={setOpen}
    >
      <ChatLog
        turns={turns.map((turn) => ({
          ...turn,
          answer: <Answer answer={turn.answer} onLeave={leave} />,
        }))}
        empty="Pregunte por nuestros servicios, proyectos u horarios. Respondo con lo publicado en este sitio."
      />
      <Options onLeave={leave} />
      <ChatInput
        value={question}
        onChange={setQuestion}
        onAsk={ask.mutate}
        pending={ask.isPending}
        error={ask.error}
        maxLength={300}
      />
    </FloatingChat>
  );
}
