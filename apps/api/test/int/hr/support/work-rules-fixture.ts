import { workRulesSettingSchema } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { putAs } from '../../ai/support/ai-fixture.js';
import { versionAt } from '../../audit/support/doc-sgc-steps.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';

// Reglamento interno en «Mi perfil» (ajuste del 20/12/2026): un documento vigente con PDF,
// escogido como reglamento por Talento humano, y un colaborador fuera del proceso del documento.

export const WORK_RULES = '/v1/hr/work-rules';
export const MY_WORK_RULES = '/v1/hr/me/work-rules';

export interface DesignatedRules {
  readonly hr: Person;
  readonly worker: Person;
  readonly documentId: string;
  readonly code: string;
}

export async function documentCode(s: AccessScenario, id: string): Promise<string> {
  const row = await s.inTenant((tx) =>
    tx.docDocument.findUniqueOrThrow({ where: { id }, select: { code: true } }),
  );
  return row.code;
}

/** Versión del ajuste del reglamento; nula si nunca se escogió. */
export async function rulesVersion(s: AccessScenario, person: Person): Promise<number | null> {
  return workRulesSettingSchema.parse((await s.get(WORK_RULES, person.session)).body).version;
}

/** Petición para escoger el reglamento por su código, con la versión vista si ya había uno. */
export function putRules(
  s: AccessScenario,
  person: Person,
  code: string,
  version: number | null,
): request.Test {
  const call = putAs(s, WORK_RULES, person, { code });
  return version === null ? call : call.set('If-Match', `"${String(version)}"`);
}

/** Escoge el reglamento por su código; si ya había uno, lo cambia con su versión. */
export async function chooseRules(
  s: AccessScenario,
  person: Person,
  code: string,
): Promise<request.Response> {
  return putRules(s, person, code, await rulesVersion(s, person));
}

export async function designatedRules(s: AccessScenario, label: string): Promise<DesignatedRules> {
  const { id } = await versionAt(s, ['submit', 'review', 'approve', 'publish']);
  const code = await documentCode(s, id);
  const suffix = uuidv7().slice(-6);
  const hr = await s.person(`rit-th-${label}-${suffix}`, ['TALENTO_HUMANO']);
  const worker = await s.person(`rit-colab-${label}-${suffix}`, ['COLABORADOR']);
  const saved = await chooseRules(s, hr, code);
  if (saved.status !== 204) throw new Error(`No se escogió el reglamento: ${saved.text}`);
  return { hr, worker, documentId: id, code };
}
