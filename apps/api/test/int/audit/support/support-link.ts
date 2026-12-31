import { createdResponseSchema, type SystemRoleCode } from '@arza/contracts';
import type request from 'supertest';
import { expect } from 'vitest';

import type { AccessScenario } from '../../iam/support/access-scenario.js';

// Lo común de los soportes que se abren desde la pantalla de su registro.

export interface SupportLink {
  readonly reader: SystemRoleCode;
  readonly denied: SystemRoleCode;
  /** Ruta del enlace de descarga de un registro recién preparado. */
  readonly prepare: (s: AccessScenario) => Promise<string>;
}

export async function created(test: request.Test): Promise<string> {
  const response = await test;
  expect(response.status, response.text).toBe(201);
  return createdResponseSchema.parse(response.body).id;
}
