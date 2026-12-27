import {
  contractAmendmentCreatedSchema,
  contractAmendmentListResponseSchema,
  type ContractAmendment,
} from '@arza/contracts';
import type request from 'supertest';
import { expect, it } from 'vitest';

import { samplePdf } from '../doc/support/file-scenario.js';
import { FormScenario } from '../doc/support/form-scenario.js';
import { wordText } from '../doc/support/word-template.js';
import type { Person } from '../iam/support/access-scenario.js';
import { amendmentFixture, today, type AmendmentContext } from './support/amendment-fixture.js';
import { publishPrivateForm } from './support/certificate-word.js';

// Otrosíes con el formato oficial AN-GTH-001 y AN-GTH-002 (B52, etapa 4). Datos ficticios.

const scenario = new FormScenario('otrosíes con formato oficial');

const POSITION_TERMS = { kind: 'position', change_kind: 'raise', manager: 'Dirección Técnica' };
const TELEWORK_TERMS = {
  kind: 'telework',
  telework_kind: 'autonomous',
  workplace: 'Residencia ficticia',
  days: 'Lunes a viernes',
  schedule: '8:00 a. m. a 5:00 p. m.',
  equipment: 'Computador portátil',
  software: 'Suite de oficina',
  connectivity: '50 Mbps',
  monthly_aid: '249095',
};

function prepare(context: AmendmentContext, change: object, terms: object | null): request.Test {
  return scenario
    .post(context.path, context.staff.hr.session, {
      change,
      terms,
      file_id: null,
      company_signer_id: context.director.id,
    })
    .set('Idempotency-Key', crypto.randomUUID());
}

async function only(context: AmendmentContext, person: Person): Promise<ContractAmendment> {
  const response = await scenario.get(context.path, person.session);
  const [row] = contractAmendmentListResponseSchema.parse(response.body).data;
  if (row === undefined) throw new Error('Falta la modificación.');
  return row;
}

async function act(
  context: AmendmentContext,
  id: string,
  action: 'send' | 'cancel',
  person = context.staff.hr,
): Promise<request.Response> {
  const { version } = await only(context, context.staff.hr);
  const body = action === 'cancel' ? { reason: 'Prueba ficticia.' } : {};
  return scenario
    .post(`${context.path}/${id}/actions/${action}`, person.session, body)
    .set('If-Match', `"${String(version)}"`);
}

async function raise(context: AmendmentContext): Promise<object> {
  const { positionId } = await scenario.inTenant((tx) =>
    tx.hrEmployee.findUniqueOrThrow({ where: { id: context.staff.workerEmployeeId } }),
  );
  return {
    kind: 'position_salary',
    effective_on: today(scenario, 3),
    position_id: positionId,
    salary_band: 'BANDA_2',
    salary: '4100000',
  };
}

/** El colaborador no ve lo que todavía se prepara, ni puede enviarlo; otra empresa, tampoco. */
async function assertHidden(context: AmendmentContext, id: string): Promise<void> {
  expect((await act(context, id, 'send', context.staff.worker)).status).toBe(403);
  const own = await scenario.get(context.path, context.staff.worker.session);
  expect(contractAmendmentListResponseSchema.parse(own.body).data).toEqual([]);
  const outsider = await scenario.person('otrosi-otra', ['TALENTO_HUMANO'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await act(context, id, 'send', outsider)).status).toBe(404);
}

async function assertAudited(id: string): Promise<void> {
  const events = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { entityId: id } }),
  );
  expect(events.map(({ action }) => action)).toEqual(
    expect.arrayContaining(['hr.contract.amendment_prepare', 'hr.contract.amendment_send']),
  );
}

it('el otrosí de cargo y salario se genera, se revisa y sale a firma', async () => {
  const context = await amendmentFixture(scenario, 'otrosi-oficial');
  const change = await raise(context);
  expect((await prepare(context, change, null)).status).toBe(422);
  const unpublished = await prepare(context, change, POSITION_TERMS);
  expect(unpublished.status, unpublished.text).toBe(409);
  await publishPrivateForm(scenario, 'AN-GTH-002', 'De {salario_anterior} a {salario_nuevo}');
  const created = await prepare(context, change, POSITION_TERMS);
  expect(created.status, created.text).toBe(201);
  const { id } = contractAmendmentCreatedSchema.parse(created.body);
  expect(await only(context, context.staff.hr)).toMatchObject({
    status: 'preparing',
    document_available: false,
    preparation: { format_code: 'AN-GTH-002', document: 'pending' },
  });
  expect((await prepare(context, change, POSITION_TERMS)).status).toBe(409);
  expect((await act(context, id, 'send')).status).toBe(409);
  const link = () => scenario.post(`${context.path}/${id}/download-link`, context.staff.hr.session);
  expect((await link()).status).toBe(404);
  const words: string[] = [];
  await scenario.renderPdfs({
    convertOffice: ({ content }) => {
      words.push(wordText(content));
      return Promise.resolve(samplePdf('Otrosí oficial'));
    },
  });
  expect(words.join()).toContain('De $ 3.500.000,00 a $ 4.100.000,00');
  expect((await link()).status).toBe(200);
  await assertHidden(context, id);
  const sent = await act(context, id, 'send');
  expect(sent.status, sent.text).toBe(204);
  const after = await only(context, context.staff.hr);
  expect(after).toMatchObject({ status: 'in_signature', preparation: null });
  expect(after.signers).toHaveLength(2);
  await assertAudited(id);
});

it('lo que se prepara se puede anular, y vence si pasa su fecha de efecto', async () => {
  const context = await amendmentFixture(scenario, 'otrosi-anulado');
  const change = await raise(context);
  const created = await prepare(context, change, POSITION_TERMS);
  expect(created.status, created.text).toBe(201);
  const { id } = contractAmendmentCreatedSchema.parse(created.body);
  await scenario.renderPdfs();
  await scenario.inTenant((tx) =>
    tx.hrContractAmendment.update({
      where: { id },
      data: { effectiveOn: new Date('2020-01-01T00:00:00Z') },
    }),
  );
  const late = await act(context, id, 'send');
  expect(late.status).toBe(409);
  expect(late.text).toContain('fecha de efecto ya pasó');
  expect((await act(context, id, 'cancel')).status).toBe(204);
  expect((await act(context, id, 'cancel')).status).toBe(409);
});

it('la prórroga exige un PDF y el teletrabajo, la ARL registrada', async () => {
  const context = await amendmentFixture(scenario, 'otrosi-formato', today(scenario, 60));
  const extension = { kind: 'extension', new_ends_on: today(scenario, 200) };
  const withoutFormat = await prepare(context, extension, null);
  expect(withoutFormat.status).toBe(422);
  expect(withoutFormat.text).toContain('no tiene formato oficial');
  const telework = { kind: 'work_mode', effective_on: today(scenario), work_mode: 'telework' };
  const withoutRisk = await prepare(context, telework, TELEWORK_TERMS);
  expect(withoutRisk.status).toBe(409);
  expect(withoutRisk.text).toContain('ARL');
});
