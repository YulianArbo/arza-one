import type { TrainingReport, TrainingReportResults } from '@arza/contracts';

// Cifras del informe de una capacitación interna (B53, D12). La adherencia va siempre junto a la
// cobertura, para que una nota alta con poca gente no engañe. Sin personas o sin respuestas no hay
// porcentaje: dice null, no cero.

export interface ReportPerson {
  readonly attended: boolean | null;
  readonly attempts: number;
  readonly score: number | null;
  readonly isApproved: boolean;
}

function percentage(part: number, total: number): number | null {
  return total === 0 ? null : Math.round((part * 100) / total);
}

const people = (total: number): string =>
  `${String(total)} ${total === 1 ? 'persona' : 'personas'}`;

function conclusionOf(
  results: Omit<TrainingReportResults, 'conclusion'>,
  isSession: boolean,
): string {
  const { invited, covered, coverage, answered, not_answered, approved, adherence, goal } = results;
  if (invited === 0) return 'La capacitación no tiene personas convocadas.';
  const reached = `${isSession ? 'Asistieron' : 'Respondieron'} ${String(covered)} de ${people(invited)}, una cobertura del ${String(coverage)} %.`;
  if (adherence === null) {
    return `${reached} Nadie ha respondido el cuestionario, así que no hay adherencia para comparar con la meta del ${String(goal)} %.`;
  }
  const meets = results.meets_goal === true ? 'cumple' : 'no alcanza';
  const missing =
    not_answered === 0
      ? 'Todas las personas respondieron el cuestionario.'
      : `Sin responder el cuestionario: ${people(not_answered)}.`;
  return `${reached} La adherencia fue del ${String(adherence)} % entre quienes respondieron (${people(answered)}) y ${meets} la meta del ${String(goal)} %. Aprobaron ${String(approved)}. ${missing}`;
}

export function reportResults(
  list: readonly ReportPerson[],
  goal: number,
  isSession: boolean,
): TrainingReportResults {
  const answered = list.filter(({ attempts }) => attempts > 0);
  const covered = isSession
    ? list.filter(({ attended }) => attended === true).length
    : answered.length;
  const sum = answered.reduce((total, { score }) => total + (score ?? 0), 0);
  const adherence = answered.length === 0 ? null : Math.round(sum / answered.length);
  const results = {
    invited: list.length,
    covered,
    coverage: percentage(covered, list.length),
    answered: answered.length,
    not_answered: list.length - answered.length,
    approved: list.filter(({ isApproved }) => isApproved).length,
    adherence,
    goal,
    meets_goal: adherence === null ? null : adherence >= goal,
  };
  return { ...results, conclusion: conclusionOf(results, isSession) };
}

/** Aciertos de cada pregunta, contando una vez a cada persona con su último intento. */
export function questionAdherence(
  questions: readonly { readonly id: string; readonly prompt: string }[],
  lastAttempts: readonly ReadonlySet<string>[],
): TrainingReport['questions'] {
  return questions.map(({ id, prompt }) => {
    const correct = lastAttempts.filter((right) => right.has(id)).length;
    return {
      prompt,
      answered: lastAttempts.length,
      correct,
      percentage: percentage(correct, lastAttempts.length),
    };
  });
}
