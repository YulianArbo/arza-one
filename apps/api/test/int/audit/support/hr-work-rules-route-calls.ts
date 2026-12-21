import type request from 'supertest';

import {
  designatedRules,
  documentCode,
  MY_WORK_RULES,
  putRules,
  rulesVersion,
} from '../../hr/support/work-rules-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import { versionAt } from './doc-sgc-steps.js';

// Rutas del reglamento interno en «Mi perfil» (ajuste del 20/12/2026) para el recorrido de
// auditoría.

type RouteCall = (scenario: AccessScenario) => Promise<{ readonly test: request.Test }>;

export const HR_WORK_RULES_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'PUT /v1/hr/work-rules': async (s) => {
    const { id } = await versionAt(s, ['submit', 'review', 'approve', 'publish']);
    const director = await s.person('rit-direccion-recorrido', ['DIRECCION']);
    const code = await documentCode(s, id);
    return { test: putRules(s, director, code, await rulesVersion(s, director)) };
  },
  'POST /v1/hr/me/work-rules/download-link': async (s) => {
    const { worker } = await designatedRules(s, 'pdf-recorrido');
    return { test: s.post(`${MY_WORK_RULES}/download-link`, worker.session) };
  },
  'POST /v1/hr/me/work-rules/actions/acknowledge': async (s) => {
    const { worker } = await designatedRules(s, 'lei-recorrido');
    return { test: s.post(`${MY_WORK_RULES}/actions/acknowledge`, worker.session) };
  },
};
