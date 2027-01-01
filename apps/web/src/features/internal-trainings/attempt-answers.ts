'use client';

import { trainingAttemptSchema, type TrainingAttempt } from '@arza/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';

import { ApiError } from '../../lib/api/api-error';
import { useApiClient } from '../../lib/api/api-provider';
import { isUnauthenticated, useSession } from '../session/session-provider';
import type { Selected } from './answer-field';

// Lo respondido en un intento (B53). Cada cambio se guarda enseguida en el servidor. Lo que todavía
// no ha llegado queda en la pestaña: si se cae la señal o se recarga la página, no se pierde.

type Answers = Readonly<Record<string, Selected>>;

/** Sin conexión se intenta otra vez cada tanto y cuando vuelve la señal. */
const RETRY_MS = 5000;

const waitingSchema = z.record(z.string(), z.array(z.string().nullable()));
const keyOf = (attemptId: string): string => `arza-intento-${attemptId}`;

/** Lo que quedó sin guardar. Sin almacenamiento del navegador, solo dura lo que dure la página. */
function readWaiting(attemptId: string): Answers {
  try {
    return waitingSchema.parse(JSON.parse(sessionStorage.getItem(keyOf(attemptId)) ?? '{}'));
  } catch {
    return {};
  }
}

function writeWaiting(attemptId: string, answers: Answers): void {
  try {
    if (Object.keys(answers).length === 0) sessionStorage.removeItem(keyOf(attemptId));
    else sessionStorage.setItem(keyOf(attemptId), JSON.stringify(answers));
  } catch {
    // Sin almacenamiento, lo pendiente sigue en la página.
  }
}

/** Lo que se respondió de nuevo mientras se guardaba sigue pendiente. */
function withoutSaved(waiting: Answers, saved: Answers): Answers {
  return Object.fromEntries(
    Object.entries(waiting).filter(([id, selected]) => selected !== saved[id]),
  );
}

export type SaveState = 'saved' | 'saving' | 'offline' | 'failed';

export interface AttemptAnswers {
  readonly answers: Answers;
  readonly state: SaveState;
  readonly answer: (questionId: string, selected: Selected) => void;
  /** Olvida lo pendiente: ya se envió. */
  readonly forget: () => void;
}

interface AttemptTarget {
  /** Ruta del intento en la API. */
  readonly path: string;
  readonly attempt: TrainingAttempt;
  /** El tiempo se acabó: el servidor ya lo calificó. */
  readonly onFinished: (attempt: TrainingAttempt) => void;
}

interface Waiting {
  readonly current: Answers;
}

/** Lo que falta por guardar, también en la pestaña. */
function useWaiting(attemptId: string) {
  const waiting = useRef<Answers>({});
  const keep = useCallback(
    (answers: Answers) => {
      waiting.current = answers;
      writeWaiting(attemptId, answers);
    },
    [attemptId],
  );
  return { waiting: waiting as Waiting, keep };
}

/** Guarda en el servidor un grupo de respuestas. */
function useSendBatch(path: string) {
  const api = useApiClient();
  const { session } = useSession();
  const csrfToken = session.csrf_token;
  return useCallback(
    async (batch: Answers): Promise<TrainingAttempt> => {
      const answers = Object.entries(batch).map(([question_id, selected]) => ({
        question_id,
        selected,
      }));
      const options = { body: { answers }, csrfToken, version: undefined };
      return api.patch(path, { ...options, schema: trainingAttemptSchema });
    },
    [api, csrfToken, path],
  );
}

/** Envía lo pendiente de a una petición; lo que se responda mientras tanto va en la siguiente. */
function useSaver({ path, attempt, onFinished }: AttemptTarget) {
  const { endSession } = useSession();
  const [state, setState] = useState<SaveState>('saved');
  const { waiting, keep } = useWaiting(attempt.id);
  const sendBatch = useSendBatch(path);
  const busy = useRef(false);

  const send = useCallback(async (): Promise<SaveState> => {
    while (Object.keys(waiting.current).length > 0) {
      const batch = waiting.current;
      try {
        const saved = await sendBatch(batch);
        if (saved.result === null) keep(withoutSaved(waiting.current, batch));
        else {
          keep({});
          onFinished(saved);
        }
      } catch (error) {
        if (isUnauthenticated(error)) endSession('sesion-vencida');
        return error instanceof ApiError && !error.isTransient ? 'failed' : 'offline';
      }
    }
    return 'saved';
  }, [endSession, keep, onFinished, sendBatch, waiting]);

  const flush = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setState('saving');
    void send().then((next) => {
      busy.current = false;
      setState(next);
    });
  }, [send]);

  return { state, waiting, keep, flush };
}

function useRetry(state: SaveState, flush: () => void): void {
  useEffect(() => {
    if (state !== 'offline') return;
    const timer = setInterval(flush, RETRY_MS);
    window.addEventListener('online', flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', flush);
    };
  }, [state, flush]);
}

export function useAttemptAnswers(target: AttemptTarget): AttemptAnswers {
  const { attempt } = target;
  const [answers, setAnswers] = useState<Answers>(() => ({
    ...Object.fromEntries(attempt.questions.map(({ id, selected }) => [id, selected])),
    ...readWaiting(attempt.id),
  }));
  const { state, waiting, keep, flush } = useSaver(target);
  useRetry(state, flush);
  // Lo que quedó sin guardar antes de recargar se envía al volver.
  useEffect(() => {
    const left = readWaiting(attempt.id);
    if (Object.keys(left).length === 0) return;
    keep({ ...left, ...waiting.current });
    flush();
  }, [attempt.id, flush, keep, waiting]);

  return {
    answers,
    state,
    answer: (questionId, selected) => {
      setAnswers((current) => ({ ...current, [questionId]: selected }));
      keep({ ...waiting.current, [questionId]: selected });
      flush();
    },
    forget: () => {
      keep({});
    },
  };
}
