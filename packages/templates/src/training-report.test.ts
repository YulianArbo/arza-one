import { expect, it } from 'vitest';

import { trainingReportBody } from './training-report.js';

const report = {
  facts: [['Tema', 'Uso de <extintores>']],
  results: [['Cobertura', '50 %']],
  people: { head: ['Colaborador', 'Nota (%)'], rows: [['Persona de prueba', '90']] },
  questions: [['1. ¿Qué es?', '50 %']],
  supports: [['Material', 'Guía']],
  closing: [['Observaciones', 'Primera línea\nSegunda línea']],
} as const;

it('trae las seis partes en orden y escapa lo que escribió una persona', () => {
  const html = trainingReportBody(report);
  const titles = [...html.matchAll(/<h2>(\d)\./gu)].map((match) => match[1]);
  expect(titles).toEqual(['1', '2', '3', '4', '5', '6']);
  expect(html).toContain('Uso de &lt;extintores&gt;');
  expect(html).toContain('Primera línea<br>Segunda línea');
  expect(html).toContain('Persona de prueba');
});

it('sin personas ni preguntas lo dice', () => {
  const html = trainingReportBody({
    ...report,
    people: { head: ['Colaborador'], rows: [] },
    questions: [],
  });
  expect(html).toContain('La capacitación no tiene personas convocadas.');
  expect(html).toContain('Sin preguntas.');
});
