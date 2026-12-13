'use client';

import type { AiAnswer } from '@arza/contracts';
import { Button } from '@arza/ui';
import { usePathname } from 'next/navigation';
import { useState, type JSX } from 'react';

import { ChatInput, ChatLog, FloatingChat } from '../../components/floating-chat';
import { AnswerCard } from './assistant-answer';
import { useAsk, useAssistantStatus } from './assistant-queries';
import { AI_NOTICE, ASSISTANT_PATHS } from './labels';

// Asistente flotante (B49, E7): las preguntas de B47 en una ventana tipo chat que acompaña a la
// persona de una pantalla a otra. La conversación vive solo en la memoria de la página (decisión 15
// de B49): se borra al recargar o al cerrar sesión. Cada pregunta se responde por separado.

interface Turn {
  readonly question: string;
  readonly answer: AiAnswer;
}

function ClearButton({ onClear }: { readonly onClear: () => void }): JSX.Element {
  return (
    <Button variant="ghost" size="sm" className="self-start" onClick={onClear}>
      Borrar la conversación
    </Button>
  );
}

function Conversation(props: {
  readonly turns: readonly Turn[];
  readonly onTurns: (turns: readonly Turn[]) => void;
}): JSX.Element {
  const { turns, onTurns } = props;
  const [question, setQuestion] = useState('');
  const ask = useAsk((answer, asked) => {
    setQuestion('');
    onTurns([...turns, { question: asked, answer }]);
  });
  return (
    <>
      <ChatLog
        turns={turns.map((turn) => ({
          id: turn.answer.request_id,
          question: turn.question,
          answer: <AnswerCard answer={turn.answer} />,
        }))}
        empty="Pregunte por un procedimiento, una política o un formato. El asistente solo usa los documentos que usted puede abrir."
      />
      {turns.length === 0 ? null : (
        <ClearButton
          onClear={() => {
            onTurns([]);
          }}
        />
      )}
      <ChatInput
        value={question}
        onChange={setQuestion}
        onAsk={ask.execute}
        pending={ask.pending}
        error={ask.error}
        maxLength={500}
      />
      {ask.dialog}
    </>
  );
}

/** Solo aparece si la persona puede preguntar, y no sobre la página del asistente. */
export function AssistantChat(): JSX.Element | null {
  const pathname = usePathname();
  const status = useAssistantStatus();
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const [open, setOpen] = useState(false);
  const available = status.data?.enabled_use_cases.includes('doc_search') === true;
  if (!available || pathname === ASSISTANT_PATHS.home) return null;
  return (
    <FloatingChat
      title="Asistente"
      description={`${AI_NOTICE} El asistente propone; usted decide. Esta conversación no se guarda.`}
      labels={{ open: 'Abrir el asistente', close: 'Cerrar el asistente' }}
      open={open}
      onOpenChange={setOpen}
    >
      <Conversation turns={turns} onTurns={setTurns} />
    </FloatingChat>
  );
}
