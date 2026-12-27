import type { Experience, SocialSecurityRecord } from '@arza/contracts';

// Reglas de la ficha del colaborador (B52) que no dependen de la base de datos. Las fechas son
// días de calendario «aaaa-mm-dd».

const ADULT_AGE = 18;

/** Edad cumplida ese día. */
export function ageOn(birthDate: string, day: string): number {
  const years = Number(day.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return day.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

export function isMinorOn(birthDate: string, day: string): boolean {
  return ageOn(birthDate, day) < ADULT_AGE;
}

const DAY_MS = 86_400_000;

/** La ARL cubre desde el día calendario siguiente a la afiliación (Decreto 1072/2015, 2.2.4.2.2.6). */
export function riskCoverageStart(affiliatedOn: string): string {
  return new Date(Date.parse(affiliatedOn) + DAY_MS).toISOString().slice(0, 10);
}

/** Por qué la ARL impide vincular a la persona; null si cumple o se justificó. */
export function riskProblem(record: SocialSecurityRecord | null, hireDate: string): string | null {
  const risk = record?.risk;
  if (risk?.status === 'not_applicable' || (risk?.late_justification ?? null) !== null) return null;
  if (risk?.status !== 'affiliated' || risk.affiliated_on === null) {
    return 'Registre la afiliación a la ARL en la pestaña Seguridad social antes de vincular.';
  }
  if (riskCoverageStart(risk.affiliated_on) <= hireDate) return null;
  return 'La ARL debe quedar afiliada al menos un día antes de que la persona empiece a trabajar.';
}

const DAYS_PER_MONTH = 365.25 / 12;

/** Meses trabajados, sin contar dos veces los periodos que se cruzan. */
export function experienceMonths(
  jobs: readonly Pick<Experience, 'starts_on' | 'ends_on'>[],
  today: string,
): number {
  const periods = jobs
    .map((job) => ({ from: Date.parse(job.starts_on), to: Date.parse(job.ends_on ?? today) }))
    .filter(({ from, to }) => to >= from)
    .sort((a, b) => a.from - b.from);
  let days = 0;
  let covered = Number.NEGATIVE_INFINITY;
  for (const { from, to } of periods) {
    const start = Math.max(from, covered + DAY_MS);
    if (to < start) continue;
    days += (to - start) / DAY_MS + 1;
    covered = to;
  }
  return Math.round(days / DAYS_PER_MONTH);
}
