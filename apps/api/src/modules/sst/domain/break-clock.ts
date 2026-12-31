import { BREAK_EXPIRY_MINUTES } from '@arza/contracts';

// El tiempo de una pausa activa lo mide el servidor (B53): lo que estuvo en «Pausar» no suma, y una
// pausa iniciada que no se terminó en una hora se descarta.

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;

export interface RunningBreak {
  readonly startedAt: Date;
  readonly pausedAt: Date | null;
  readonly pausedSeconds: number;
}

export function isExpired(run: Pick<RunningBreak, 'startedAt'>, now: Date): boolean {
  return now.getTime() - run.startedAt.getTime() > BREAK_EXPIRY_MINUTES * MINUTE_MS;
}

/** Segundos en pausa hasta ahora, con la pausa en curso si la hay. */
export function pausedSecondsAt(run: RunningBreak, now: Date): number {
  if (run.pausedAt === null) return run.pausedSeconds;
  return run.pausedSeconds + Math.floor((now.getTime() - run.pausedAt.getTime()) / SECOND_MS);
}

/** Minutos completos de pausa activa, sin el tiempo detenido. */
export function activeMinutes(run: RunningBreak, now: Date): number {
  const elapsed = now.getTime() - run.startedAt.getTime();
  return Math.max(0, Math.floor((elapsed - pausedSecondsAt(run, now) * SECOND_MS) / MINUTE_MS));
}

export function minutesBefore(at: Date, minutes: number): Date {
  return new Date(at.getTime() - minutes * MINUTE_MS);
}
