import { expect, it } from 'vitest';

import { questionAdherence, reportResults, type ReportPerson } from './training-report.js';

const person = (extra: Partial<ReportPerson> = {}): ReportPerson => ({
  attended: null,
  attempts: 0,
  score: null,
  isApproved: false,
  ...extra,
});

it('sin convocados ni respuestas no divide por cero', () => {
  const empty = reportResults([], 80, false);
  expect(empty).toMatchObject({ coverage: null, adherence: null, meets_goal: null });
  expect(empty.conclusion).toContain('no tiene personas convocadas');
  const silent = reportResults([person()], 80, false);
  expect(silent).toMatchObject({ coverage: 0, adherence: null, not_answered: 1 });
  expect(silent.conclusion).toContain('Nadie ha respondido');
  expect(questionAdherence([{ id: 'a', prompt: 'P' }], [])).toEqual([
    { prompt: 'P', answered: 0, correct: 0, percentage: null },
  ]);
});

it('promedia la mejor nota de quienes respondieron y la pone junto a la cobertura', () => {
  const list = [
    person({ attempts: 2, score: 90, isApproved: true }),
    person({ attempts: 1, score: 69 }),
    person(),
  ];
  const results = reportResults(list, 80, false);
  expect(results).toMatchObject({
    invited: 3,
    covered: 2,
    coverage: 67,
    answered: 2,
    not_answered: 1,
    approved: 1,
    adherence: 80,
    meets_goal: true,
  });
  expect(results.conclusion).toContain('Respondieron 2 de 3 personas, una cobertura del 67 %');
  expect(results.conclusion).toContain('cumple la meta del 80 %');
  expect(results.conclusion).toContain('Sin responder el cuestionario: 1 persona.');
  expect(reportResults(list, 81, false).conclusion).toContain('no alcanza la meta del 81 %');
});

it('en una sesión la cobertura es la asistencia, no las respuestas', () => {
  const list = [person({ attended: true, attempts: 1, score: 100 }), person({ attended: true })];
  const results = reportResults([...list, person({ attended: false })], 80, true);
  expect(results).toMatchObject({ covered: 2, coverage: 67, answered: 1, adherence: 100 });
  expect(results.conclusion).toContain('Asistieron 2 de 3');
  expect(reportResults(list.slice(0, 1), 80, true).conclusion).toContain('Todas las personas');
});

it('cada pregunta cuenta una vez a cada persona', () => {
  const questions = [
    { id: 'a', prompt: 'Uno' },
    { id: 'b', prompt: 'Dos' },
  ];
  const rights = [new Set(['a']), new Set(['a', 'b']), new Set<string>()];
  expect(questionAdherence(questions, rights)).toMatchObject([
    { answered: 3, correct: 2, percentage: 67 },
    { answered: 3, correct: 1, percentage: 33 },
  ]);
});
