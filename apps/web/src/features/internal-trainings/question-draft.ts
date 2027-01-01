import {
  saveTrainingQuestionSchema,
  type SaveTrainingQuestion,
  type TrainingQuestionKind,
} from '@arza/contracts';

import { problemsOf } from '../finance/ledger-ui';

// Lo que se va escribiendo de una pregunta (B53) y su paso a lo que recibe la API. Una sola lista de
// filas sirve para todas las clases: cada una usa de ella lo que necesita.

export interface DraftRow {
  readonly text: string;
  /** La pareja, solo al relacionar. */
  readonly match: string;
  readonly correct: boolean;
}

export interface QuestionDraft {
  readonly kind: TrainingQuestionKind;
  readonly prompt: string;
  readonly points: string;
  readonly explanation: string;
  readonly rows: readonly DraftRow[];
  /** Verdadero o falso; vacío mientras no escoja. */
  readonly truth: '' | 'true' | 'false';
}

export const EMPTY_ROW: DraftRow = { text: '', match: '', correct: false };

const EMPTY: QuestionDraft = {
  kind: 'single',
  prompt: '',
  points: '1',
  explanation: '',
  rows: [EMPTY_ROW, EMPTY_ROW, EMPTY_ROW],
  truth: '',
};

function rowsOf(content: SaveTrainingQuestion): readonly DraftRow[] {
  switch (content.kind) {
    case 'true_false':
      return EMPTY.rows;
    case 'match':
      return content.pairs.map(({ item, match }) => ({ text: item, match, correct: false }));
    case 'order':
      return content.steps.map((text) => ({ ...EMPTY_ROW, text }));
    default: {
      const correct = [content.correct].flat();
      return content.options.map((text, index) => ({
        text,
        match: '',
        correct: correct.includes(index),
      }));
    }
  }
}

export function draftOf(content: SaveTrainingQuestion | undefined): QuestionDraft {
  if (content === undefined) return EMPTY;
  return {
    kind: content.kind,
    prompt: content.prompt,
    points: String(content.points),
    explanation: content.explanation ?? '',
    rows: rowsOf(content),
    truth: content.kind === 'true_false' ? (content.correct ? 'true' : 'false') : '',
  };
}

/** Las filas en blanco no cuentan: no obligan a borrarlas. */
function answerOf({ kind, rows, truth }: QuestionDraft): object {
  const filled = rows.filter(({ text, match }) => text.trim() !== '' || match.trim() !== '');
  const texts = filled.map(({ text }) => text);
  const marked = filled.flatMap(({ correct }, index) => (correct ? [index] : []));
  switch (kind) {
    case 'true_false':
      return { correct: truth === '' ? undefined : truth === 'true' };
    case 'match':
      return { pairs: filled.map(({ text, match }) => ({ item: text, match })) };
    case 'order':
      return { steps: texts };
    case 'multiple':
      return { options: texts, correct: marked };
    default:
      return { options: texts, correct: marked[0] };
  }
}

type Checked =
  | { readonly content: SaveTrainingQuestion }
  | { readonly problems: Readonly<Record<string, string>> };

/** La pregunta lista para guardar, o lo que le falta, con el campo que lo dice. */
export function checkDraft(draft: QuestionDraft): Checked {
  const { kind, prompt, points, explanation } = draft;
  const answer = answerOf(draft);
  const result = saveTrainingQuestionSchema.safeParse({
    kind,
    prompt,
    points: Number(points),
    explanation: explanation.trim() === '' ? null : explanation,
    ...answer,
  });
  if (result.success) return { content: result.data };
  const { steps, pairs, options = steps ?? pairs, correct, ...rest } = problemsOf(result.error);
  const unmarked = 'correct' in answer && answer.correct === undefined;
  return {
    problems: {
      ...rest,
      ...(options === undefined ? {} : { options }),
      ...(correct === undefined
        ? {}
        : { correct: unmarked ? 'Marque la respuesta correcta.' : correct }),
    },
  };
}
