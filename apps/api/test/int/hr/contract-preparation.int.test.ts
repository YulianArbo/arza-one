import { downloadLinkResponseSchema, laborContractListResponseSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { samplePdf } from '../doc/support/file-scenario.js';
import { FormScenario } from '../doc/support/form-scenario.js';
import { wordText } from '../doc/support/word-template.js';
import type { Person } from '../iam/support/access-scenario.js';
import { publishPrivateForm } from './support/certificate-word.js';
import {
  contractAction,
  detailOf,
  indefiniteTerms,
  preparationOf,
  preparingHiring,
  recordForFormat,
  saveTerms,
  type PreparationContext,
} from './support/preparation-fixture.js';

// Contrato laboral con el formato oficial (B52, etapa 4): condiciones, PDF para revisar y envío a
// firma. Datos ficticios.

const scenario = new FormScenario('contrato con formato oficial');
const WORD = 'Oficial {nombre} / {cargo} / {salario} / {horario} / {empresa_representante}';

async function contractRow(context: PreparationContext) {
  return scenario.inTenant((tx) =>
    tx.hrContract.findFirstOrThrow({ where: { employeeId: context.employeeId } }),
  );
}

/** El registro y su PDF solo se ven desde la ficha: Calidad no los encuentra. */
async function assertPrivate(context: PreparationContext, quality: Person): Promise<void> {
  const { formRecordId } = await contractRow(context);
  const record = await scenario.inTenant((tx) =>
    tx.docFormRecord.findUniqueOrThrow({ where: { id: formRecordId ?? '' } }),
  );
  expect(record.classification).toBe('confidential');
  expect((await scenario.get(`/v1/form-records/${record.id}`, quality.session)).status).toBe(404);
  const file = await scenario.get(`/v1/files/${record.pdfFileId ?? ''}`, quality.session);
  expect(file.status).toBe(404);
}

/** Dice qué falta: datos de la persona y, después, el formato publicado. */
async function completesData(context: PreparationContext): Promise<void> {
  const saved = await saveTerms(scenario, context, indefiniteTerms());
  expect(saved.status, saved.text).toBe(204);
  expect((await contractRow(context)).terms).not.toContain('Barranquilla');
  const incomplete = await contractAction(scenario, context, 'generate');
  expect(incomplete.status).toBe(409);
  expect(incomplete.text).toContain('Contacto de emergencia');
  await recordForFormat(scenario, context);
  const unpublished = await contractAction(scenario, context, 'generate');
  expect(unpublished.status).toBe(409);
  expect(unpublished.text).toContain('Calidad debe publicar CT-GTH-001');
}

async function assertSent(context: PreparationContext): Promise<void> {
  const after = await detailOf(scenario, context.hr, context.path);
  expect(after.contract).toMatchObject({ status: 'in_signature', preparation: null });
  expect(after.contract?.signers.map(({ role }) => role)).toHaveLength(2);
  expect(after.contract?.record_code).toMatch(/^CT-GTH-001-/u);
  const events = await scenario.inTenant(async (tx) =>
    tx.auditEvent.findMany({ where: { entityId: (await contractRow(context)).id } }),
  );
  expect(events.map(({ action }) => action)).toEqual(
    expect.arrayContaining(['hr.contract.terms_save', 'hr.contract.generate', 'hr.contract.send']),
  );
  expect(JSON.stringify(events.map(({ changes }) => changes))).not.toContain('Barranquilla');
}

it('se genera con la ficha, se revisa y sale a firma', async () => {
  const context = await preparingHiring(scenario);
  const first = await detailOf(scenario, context.hr, context.path);
  expect(first.contract).toMatchObject({
    status: 'preparing',
    document_available: false,
    sign_by: null,
    signers: [],
    preparation: { format_code: 'CT-GTH-001', format_ready: false, terms: null, document: 'none' },
  });
  expect(first.contract?.preparation?.missing).toContain('EPS (Seguridad social)');
  expect((await contractAction(scenario, context, 'generate')).text).toContain('las condiciones');

  await completesData(context);
  const quality = await publishPrivateForm(scenario, 'CT-GTH-001', WORD);
  const generated = await contractAction(scenario, context, 'generate');
  expect(generated.status, generated.text).toBe(204);
  expect(await preparationOf(scenario, context)).toMatchObject({
    format_ready: true,
    document: 'pending',
    missing: [],
  });
  expect((await contractAction(scenario, context, 'send')).status).toBe(409);
  const words: string[] = [];
  await scenario.renderPdfs({
    convertOffice: ({ content }) => {
      words.push(wordText(content));
      return Promise.resolve(samplePdf('Contrato oficial'));
    },
  });
  expect(words.join()).toContain('Analista / $ 3.500.000');
  expect(words.join()).toContain('Lunes a viernes');
  expect((await preparationOf(scenario, context)).document).toBe('ready');
  const link = await scenario.post(`${context.path}/contract/download-link`, context.hr.session);
  expect(link.status, link.text).toBe(200);
  expect(downloadLinkResponseSchema.parse(link.body).url).toBeTruthy();
  await assertPrivate(context, quality);

  const sent = await contractAction(scenario, context, 'send');
  expect(sent.status, sent.text).toBe(204);
  await assertSent(context);
});

it('cambiar las condiciones retira el PDF y cancelar no necesita firma', async () => {
  const context = await preparingHiring(scenario);
  expect((await saveTerms(scenario, context, indefiniteTerms())).status).toBe(204);
  const { id } = await contractRow(context);
  await scenario.inTenant((tx) =>
    tx.hrContract.update({ where: { id }, data: { formRecordId: crypto.randomUUID() } }),
  );
  const changed = await saveTerms(scenario, context, indefiniteTerms({ transport_aid: false }));
  expect(changed.status, changed.text).toBe(204);
  expect((await contractRow(context)).formRecordId).toBeNull();
  const other = { ...indefiniteTerms(), type: 'fixed', cause: 'Reemplazo temporal', trial_days: 0 };
  expect((await saveTerms(scenario, context, other)).status).toBe(422);
  const { employee } = await detailOf(scenario, context.hr, context.path);
  const cancelled = await scenario
    .post(`${context.path}/actions/cancel-hiring`, context.hr.session, { reason: 'Desistió.' })
    .set('If-Match', `"${String(employee.version)}"`);
  expect(cancelled.status, cancelled.text).toBe(204);
  expect(await contractRow(context)).toMatchObject({ status: 'cancelled', envelopeId: null });
});

it('solo Talento Humano prepara el contrato y solo en su empresa', async () => {
  const context = await preparingHiring(scenario);
  const path = `${context.path}/contract/actions/generate`;
  const worker = await scenario.person('sin-permiso', ['COLABORADOR']);
  const outsider = await scenario.person('otra-empresa', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  for (const [person, status] of [
    [worker, 403],
    [outsider, 404],
  ] as const) {
    const generated = await scenario.post(path, person.session, {}).set('If-Match', '"1"');
    expect(generated.status).toBe(status);
    expect((await saveTerms(scenario, context, indefiniteTerms(), person)).status).toBe(status);
    expect((await contractAction(scenario, context, 'send', person)).status).toBe(status);
  }
  // Quien firmará por la empresa todavía no tiene un documento que ver.
  const early = await scenario.post(
    `${context.path}/contract/download-link`,
    context.director.session,
  );
  expect(early.status).toBe(404);
});

it('los contratos laborales los listan Talento Humano y la Dirección, sin salarios', async () => {
  const context = await preparingHiring(scenario);
  const { id } = await contractRow(context);
  const list = (person: Person, query = '') =>
    scenario.get(`/v1/hr/contracts${query}`, person.session);
  for (const person of [context.hr, context.director]) {
    const response = await list(person, '?status=preparing&type=indefinite');
    expect(response.status, response.text).toBe(200);
    const { data } = laborContractListResponseSchema.parse(response.body);
    expect(data.find((row) => row.id === id)).toMatchObject({
      status: 'preparing',
      employee: { id: context.employeeId },
    });
    expect(response.text).not.toContain('3500000');
  }
  const [name = ''] = (await detailOf(scenario, context.hr, context.path)).employee.name.split(' ');
  const found = await list(context.hr, `?q=${encodeURIComponent(name)}&limit=1`);
  expect(laborContractListResponseSchema.parse(found.body).data).toHaveLength(1);
  const sales = await scenario.person('comercial-sin-lista', ['COMERCIAL']);
  expect((await list(sales)).status).toBe(403);
  const outsider = await scenario.person('lista-otra', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect(laborContractListResponseSchema.parse((await list(outsider)).body).data).toEqual([]);
});
