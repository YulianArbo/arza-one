import { AMENDMENT_FORMATS, CONTRACT_FORMATS, formDefinitionSchema } from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { LABOR_FORMS } from './labor-contract-forms.js';
import { isPrivateFormEntity } from './private-forms.js';

describe('formatos laborales', () => {
  it('hay uno por cada tipo de contrato y de otrosí con formato oficial', () => {
    const codes = [...Object.values(CONTRACT_FORMATS), ...Object.values(AMENDMENT_FORMATS)];
    expect(LABOR_FORMS.map(({ template }) => template.code).sort()).toEqual(codes.sort());
  });

  it('solo los llena la plataforma, son confidenciales y de un registro privado', () => {
    for (const { template, fillMode } of LABOR_FORMS) {
      expect(fillMode).toBe('system');
      expect(template.classification).toBe('confidential');
      expect(isPrivateFormEntity(template.entity_type)).toBe(true);
      expect(formDefinitionSchema.safeParse(template.definition).success).toBe(true);
    }
  });
});
