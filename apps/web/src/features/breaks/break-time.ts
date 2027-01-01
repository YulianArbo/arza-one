import type { BreakMaterial, OwnBreak } from '@arza/contracts';

// Horas y reloj de las pausas activas (B53). El tiempo lo cuenta el servidor: aquí solo se muestra
// lo que falta desde la hora en que la pausa empezó, sin lo que estuvo detenida.

const TIME = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** «3:15 p. m.», en la hora de Colombia. */
export function formatTime(iso: string): string {
  return TIME.format(new Date(iso));
}

/** Una hora del programa, «15:30», como «3:30 p. m.». */
export function formatSuggested(time: string): string {
  return formatTime(`2026-01-01T${time}:00-05:00`);
}

type Run = Pick<OwnBreak, 'started_at' | 'paused_at' | 'paused_seconds'>;

/** Segundos de pausa activa hasta `now`, la hora del servidor en milisegundos. */
export function elapsedSeconds(run: Run, now: number): number {
  const until = run.paused_at === null ? now : Date.parse(run.paused_at);
  const seconds = Math.floor((until - Date.parse(run.started_at)) / 1000) - run.paused_seconds;
  return Math.max(0, seconds);
}

/** «4:05». */
export function clockText(seconds: number): string {
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Paso que toca según el tiempo, repartido por igual. */
export function stepAt(elapsed: number, total: number, steps: number): number {
  if (steps === 0) return 0;
  return Math.min(steps - 1, Math.floor((elapsed * steps) / total));
}

export function minutesText(minutes: number): string {
  return minutes === 1 ? '1 minuto' : `${String(minutes)} minutos`;
}

/** La que se abre con «Hacer la pausa ahora»: la asignada por SST o la que sigue en la lista. */
export function nextMaterial(
  routine: BreakMaterial | null,
  materials: readonly BreakMaterial[],
  counted: number,
): BreakMaterial | undefined {
  return routine ?? materials[counted % Math.max(1, materials.length)];
}
