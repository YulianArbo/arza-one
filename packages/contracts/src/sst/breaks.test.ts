import { describe, expect, it } from 'vitest';

import type { PermissionCode } from '../iam/permissions.js';
import { systemRoleGrants } from '../iam/role-matrix.js';
import { SYSTEM_ROLES } from '../iam/roles.js';
import {
  createBreakProgramSchema,
  recordBreakSchema,
  requestBreakAdjustmentSchema,
  saveBreakMaterialSchema,
} from './breaks.js';

const ID = '01900000-0000-7000-8000-000000000001';
const PROGRAM = {
  pauses_per_day: 2,
  min_minutes: 5,
  suggested_times: ['10:00', '15:30'],
  days: [1, 2, 3, 4, 5],
  reminder: true,
  valid_from: '2027-01-04',
};
const MATERIAL = {
  title: 'Rutina de ejemplo',
  type: 'VISUAL',
  minutes: 5,
  posture: 'sitting',
  source: 'Autor ficticio',
};

describe('pausas activas (B53)', () => {
  it('el programa pide una hora por pausa, en orden y sin días repetidos', () => {
    const accepts = (changes: object) =>
      createBreakProgramSchema.safeParse({ ...PROGRAM, ...changes }).success;
    expect(accepts({})).toBe(true);
    expect(accepts({ pauses_per_day: 1 })).toBe(false);
    expect(accepts({ suggested_times: ['15:30', '10:00'] })).toBe(false);
    expect(accepts({ suggested_times: ['10:00', '24:00'] })).toBe(false);
    expect(accepts({ days: [1, 1] })).toBe(false);
  });

  it('el material exige la fuente y un video con https', () => {
    expect(saveBreakMaterialSchema.safeParse(MATERIAL).success).toBe(true);
    expect(saveBreakMaterialSchema.safeParse({ ...MATERIAL, source: '' }).success).toBe(false);
    const video = { ...MATERIAL, video_url: 'http://ejemplo.test/video' };
    expect(saveBreakMaterialSchema.safeParse(video).success).toBe(false);
  });

  it('«Ya la hice» no recibe persona ni hora, y pide el material solo cuando corresponde', () => {
    const accepts = (body: object) => recordBreakSchema.safeParse(body).success;
    expect(accepts({ activity: 'own', minutes: 5 })).toBe(true);
    expect(accepts({ activity: 'material', material_id: ID, minutes: 5 })).toBe(true);
    expect(accepts({ activity: 'material', minutes: 5 })).toBe(false);
    expect(accepts({ activity: 'group', material_id: ID, minutes: 5 })).toBe(false);
    expect(accepts({ activity: 'own', minutes: 5, started_at: '2027-01-04T10:00:00Z' })).toBe(
      false,
    );
    expect(accepts({ activity: 'own', minutes: 5, employee_id: ID })).toBe(false);
  });

  it('el ajuste no admite motivo ni texto libre', () => {
    const body = { avoid: ['DE_PIE'], reason: 'texto' };
    expect(requestBreakAdjustmentSchema.safeParse(body).success).toBe(false);
  });

  it('solo SST gestiona las pausas: los nombres no llegan a otros roles', () => {
    const code: PermissionCode = 'sst.break.manage';
    const holders = SYSTEM_ROLES.map((role) => role.code).filter((role) =>
      systemRoleGrants(role).some((grant) => grant.code === code),
    );
    expect(holders).toEqual(['SST']);
  });
});
