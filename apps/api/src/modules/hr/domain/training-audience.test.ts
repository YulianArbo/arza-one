import { describe, expect, it } from 'vitest';

import {
  recipientsOf,
  sameLine,
  sourceFor,
  type TrainingOrg,
  type TrainingScope,
} from './training-audience.js';
import { progressOf, quizReady } from './training-progress.js';

// Gerente ← (Coordinador ← Analista, Compras); aparte, Comercial ← Vendedor.
const org: TrainingOrg = {
  superiorOf: new Map([
    ['gerente', null],
    ['coordinador', 'gerente'],
    ['analista', 'coordinador'],
    ['compras', 'gerente'],
    ['comercial', null],
    ['vendedor', 'comercial'],
  ]),
  unitOf: new Map([
    ['gerente', 'administrativa'],
    ['coordinador', 'finanzas'],
    ['analista', 'tesoreria'],
    ['compras', 'abastecimiento'],
    ['comercial', 'ventas'],
    ['vendedor', 'ventas'],
  ]),
  unitParentOf: new Map([
    ['administrativa', null],
    ['finanzas', 'administrativa'],
    ['tesoreria', 'finanzas'],
    ['abastecimiento', 'administrativa'],
    ['ventas', null],
  ]),
  staff: ['gerente', 'coordinador', 'analista', 'compras', 'comercial', 'vendedor'].map((id) => ({
    id,
    userId: `cuenta-${id}`,
    partyId: id,
    positionId: id,
  })),
};

const scope = (extra: Partial<TrainingScope>): TrainingScope => ({
  audience: 'team',
  areaId: null,
  employeeIds: [],
  companyWide: false,
  ownerId: 'cuenta-gerente',
  ownerPositionId: 'gerente',
  ...extra,
});

const reached = (extra: Partial<TrainingScope>) =>
  recipientsOf(org, scope(extra)).map(({ id }) => id);

describe('a quién le llega una capacitación interna', () => {
  it('todo el equipo baja todos los niveles; el directo, uno', () => {
    expect(reached({})).toEqual(['coordinador', 'analista', 'compras']);
    expect(reached({ audience: 'direct' })).toEqual(['coordinador', 'compras']);
  });

  it('un área incluye las que tiene dentro y nunca sale de la línea', () => {
    expect(reached({ audience: 'area', areaId: 'finanzas' })).toEqual(['coordinador', 'analista']);
    expect(reached({ audience: 'area', areaId: 'ventas' })).toEqual([]);
  });

  it('las personas escogidas fuera de la línea no la reciben sin el permiso de compañía', () => {
    const employeeIds = ['analista', 'vendedor'];
    expect(reached({ audience: 'people', employeeIds })).toEqual(['analista']);
    expect(reached({ audience: 'people', employeeIds, companyWide: true })).toEqual(employeeIds);
  });

  it('toda la compañía, menos quien la carga', () => {
    expect(reached({ audience: 'company', companyWide: true })).toHaveLength(5);
    expect(reached({ ownerPositionId: null })).toEqual([]);
  });

  it('dice de dónde viene y qué cargos están en la misma línea', () => {
    expect(sourceFor(org, scope({}), 'coordinador')).toBe('manager');
    expect(sourceFor(org, scope({}), 'analista')).toBe('line');
    expect(sourceFor(org, scope({ companyWide: true }), 'analista')).toBe('company');
    expect(sameLine(org, 'coordinador', 'gerente')).toBe(true);
    expect(sameLine(org, 'gerente', 'analista')).toBe(true);
    expect(sameLine(org, 'coordinador', 'coordinador')).toBe(true);
    expect(sameLine(org, 'coordinador', 'compras')).toBe(false);
    expect(sameLine(org, 'coordinador', null)).toBe(false);
  });
});

describe('cómo va cada persona', () => {
  const row = { attended: null, openedMaterialIds: [], bestScore: null, approvedAt: null };

  it('pendiente, en curso, aprobada o sin terminar', () => {
    expect(progressOf(undefined, true)).toBe('pending');
    expect(progressOf(row, true)).toBe('pending');
    expect(progressOf({ ...row, openedMaterialIds: ['a'] }, true)).toBe('in_progress');
    expect(progressOf({ ...row, attended: true }, true)).toBe('in_progress');
    expect(progressOf({ ...row, bestScore: 40 }, true)).toBe('in_progress');
    expect(progressOf({ ...row, bestScore: 40 }, false)).toBe('not_completed');
    expect(progressOf({ ...row, bestScore: 90, approvedAt: new Date() }, false)).toBe('approved');
  });

  it('responde quien abrió todo el material o asistió a la sesión', () => {
    const opened = { ...row, openedMaterialIds: ['a'] };
    expect(quizReady('self_paced', ['a', 'b'], opened)).toBe(false);
    expect(quizReady('self_paced', ['a'], opened)).toBe(true);
    expect(quizReady('self_paced', [], opened)).toBe(false);
    expect(quizReady('scheduled', ['a'], opened)).toBe(false);
    expect(quizReady('scheduled', [], { ...row, attended: true })).toBe(true);
    expect(quizReady('scheduled', [], undefined)).toBe(false);
  });
});
