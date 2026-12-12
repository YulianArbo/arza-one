import { formDefinitionSchema } from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { PILOT_FORMS } from './pilot-forms.js';
import {
  EMPLOYMENT_CERTIFICATE_CODE,
  MEETING_MINUTES_CODE,
  PRIORITY_FORMS,
} from './priority-forms.js';

// Formatos digitalizados primero en B49 (decisión 17): sus campos son válidos para el diseñador,
// entran en la semilla y el certificado laboral es confidencial y pasa por Dirección.

describe('formatos priorizados (B49)', () => {
  it('tienen campos válidos y quedan en la semilla de formatos', () => {
    for (const form of PRIORITY_FORMS) {
      expect(() => formDefinitionSchema.parse(form.template.definition)).not.toThrow();
    }
    const codes = PILOT_FORMS.map((form) => form.template.code);
    expect(codes).toEqual(
      expect.arrayContaining([MEETING_MINUTES_CODE, EMPLOYMENT_CERTIFICATE_CODE]),
    );
  });

  it('el certificado laboral es confidencial y lo aprueba Dirección', () => {
    const certificate = PRIORITY_FORMS.find((f) => f.template.code === EMPLOYMENT_CERTIFICATE_CODE);
    expect(certificate?.template).toMatchObject({
      classification: 'confidential',
      workflow_key: 'doc.form_record.direction',
    });
  });
});
