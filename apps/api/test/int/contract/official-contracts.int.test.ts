import {
  contractDetailSchema,
  contractOptionsSchema,
  createdResponseSchema,
  type ContractDetail,
} from '@arza/contracts';
import type request from 'supertest';
import { beforeAll, expect, it } from 'vitest';

import { renderPendingContracts, seedContracts } from '../../../src/modules/contract/index.js';
import {
  loadOfficialLibrary,
  officialLibrarySchema,
} from '../../../src/modules/contract/application/official-library.js';
import { systemClock } from '../../../src/platform/clock/clock.js';
import { samplePdf, storage } from '../doc/support/file-scenario.js';
import { FormScenario } from '../doc/support/form-scenario.js';
import { wordText } from '../doc/support/word-template.js';
import {
  publishOfficialWord,
  publishWordOutput,
  type PublishedWord,
} from '../hr/support/certificate-word.js';
import { directorParty } from '../hr/support/hiring-fixture.js';
import type { Person } from '../iam/support/access-scenario.js';
import { consentFor, organizationBody } from '../party/support/party-scenario.js';
import { apiDatabase, tenantWorkerDatabase } from '../support/integration-database.js';
import { putVersioned } from '../fin/support/ledger-steps.js';
import { data } from '../audit/support/contract-steps.js';

// Contratos comerciales y de terceros con el formato oficial (B52, etapa 4): la carga de las
// cláusulas, la ficha del formato, el Word y quién firma por la empresa. Textos ficticios.

const scenario = new FormScenario('contratos con formato oficial');
const clause = (code: string, number: string, body: string) => ({
  key: `${code.toLowerCase()}-${number}`,
  title: `Cláusula ${number}`,
  numbered: true,
  body,
});
const library = officialLibrarySchema.parse({
  'CT-COM-003': [
    clause('CT-COM-003', '01', 'Texto oficial ficticio de la primera cláusula.'),
    clause('CT-COM-003', '02', 'Texto oficial ficticio de la segunda cláusula.'),
  ],
  'CT-DG-001': [clause('CT-DG-001', '01', 'Texto oficial ficticio de datos personales.')],
});
const WORD =
  'Con {cliente_nombre} / {empresa_representante} / {clausula_penal} / {c01} / {c02}' +
  '{#adicionales} / {ordinal}: {titulo}{/adicionales}';
const PARTICULARS = {
  calidad_contraparte: 'Proveedor',
  vigencia: 'dos (2) años',
  clausula_penal: 'veinte (20) SMMLV',
};

let sales: Person;
let director: Person;
let partyId: string;

beforeAll(async () => {
  await seedContracts(apiDatabase(), [scenario.tenant.id, scenario.otherTenant.id], systemClock);
  sales = await scenario.person('comercial-oficial', ['COMERCIAL']);
  director = await scenario.director();
  const signer = await directorParty(scenario);
  await scenario.inTenant((tx) =>
    tx.user.update({ where: { id: director.id }, data: { partyId: signer } }),
  );
  await consentFor(scenario);
  const party = await scenario.post('/v1/parties', sales.session, organizationBody());
  partyId = createdResponseSchema.parse(party.body).id;
});

const load = () =>
  loadOfficialLibrary(apiDatabase(), scenario.clock, { email: sales.email, library });

async function optionsOf(person: Person) {
  const response = await scenario.get('/v1/contracts/options', person.session);
  expect(response.status, response.text).toBe(200);
  return contractOptionsSchema.parse(response.body);
}

async function create(overrides: object = {}): Promise<request.Response> {
  const template = (await optionsOf(sales)).templates.find(({ code }) => code === 'CT-COM-003');
  return scenario.post('/v1/contracts', sales.session, {
    ...data(scenario),
    template_id: template?.id,
    party_id: partyId,
    quote_id: null,
    value: null,
    payment_terms: null,
    company_signer_id: director.id,
    particulars: PARTICULARS,
    ...overrides,
  });
}

async function detail(id: string): Promise<ContractDetail> {
  const response = await scenario.get(`/v1/contracts/${id}`, sales.session);
  expect(response.status, response.text).toBe(200);
  return contractDetailSchema.parse(response.body);
}

async function step(person: Person, id: string, action: string): Promise<void> {
  const { version } = await detail(id);
  const response = await scenario
    .post(`/v1/contracts/${id}/actions/${action}`, person.session, {})
    .set('If-Match', `"${String(version)}"`);
  expect(response.status, response.text).toBe(204);
}

/** Una pasada del worker; devuelve los Word que convirtió. */
async function render(): Promise<string[]> {
  const words: string[] = [];
  await renderPendingContracts({
    database: tenantWorkerDatabase(scenario.tenant.id),
    clock: scenario.clock,
    storage: storage(),
    convertHtml: () => Promise.resolve(samplePdf('Maqueta anterior')),
    convertOffice: ({ content }) => {
      words.push(wordText(content));
      return Promise.resolve(samplePdf('Contrato oficial'));
    },
  });
  return words;
}

it('la carga reemplaza las cláusulas una sola vez y respeta los borradores abiertos', async () => {
  const open = await create({ company_signer_id: null, particulars: {} });
  expect(open.status, open.text).toBe(201);
  const { id } = createdResponseSchema.parse(open.body);
  expect(Object.fromEntries((await load()) ?? [])).toEqual({
    'CT-COM-003': 'open_drafts',
    'CT-DG-001': 'loaded',
  });
  // El contrato anterior sale con la maqueta de siempre.
  expect((await detail(id)).template.official).toBe(false);
  await step(sales, id, 'submit');
  await step(director, id, 'approve');
  expect(await render()).toEqual([]);
  expect(Object.fromEntries((await load()) ?? [])).toEqual({
    'CT-COM-003': 'loaded',
    'CT-DG-001': 'already',
  });
  const { templates, company_signers: signers } = await optionsOf(sales);
  expect(templates.find(({ code }) => code === 'CT-COM-003')).toMatchObject({
    official: true,
    clauses: [{ key: 'ct-com-003-01', required: true }, { key: 'ct-com-003-02' }],
  });
  expect(signers.map((signer) => signer.id)).toEqual([director.id]);
  const nobody = { email: 'nadie@demo.test', library };
  expect(await loadOfficialLibrary(apiDatabase(), scenario.clock, nobody)).toBeNull();
  // La otra empresa conserva su biblioteca.
  const outsider = await scenario.person('comercial-ajeno', ['COMERCIAL'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await optionsOf(outsider)).templates.every(({ official }) => !official)).toBe(true);
});

/** Sin el Word publicado, sin la ficha completa o sin firmante autorizado no se crea. */
async function rejectsIncomplete(): Promise<PublishedWord> {
  const unpublished = await create();
  expect(unpublished.status).toBe(409);
  expect(unpublished.text).toContain('Calidad debe publicar CT-COM-003');
  const word = await publishOfficialWord(scenario, 'CT-COM-003', WORD);
  const incomplete = await create({ particulars: { ...PARTICULARS, vigencia: '' } });
  expect(incomplete.status).toBe(422);
  expect(incomplete.text).toContain('Vigencia del acuerdo');
  expect((await create({ company_signer_id: null })).status).toBe(422);
  expect((await create({ company_signer_id: sales.id })).status).toBe(422);
  return word;
}

/** Las cláusulas oficiales conservan su orden; las agregadas van al final. */
async function editDraft(id: string, before: ContractDetail): Promise<void> {
  const [first, second] = before.clauses.map(({ clause_key: key, title }) => ({
    clause_key: key,
    title,
    body: null,
  }));
  const added = { clause_key: null, title: 'Sede de las reuniones', body: 'Serán virtuales.' };
  const saved = await putVersioned(
    scenario,
    `/v1/contracts/${id}`,
    sales,
    {
      ...data(scenario),
      value: null,
      payment_terms: null,
      company_signer_id: director.id,
      particulars: { ...PARTICULARS, clausula_penal: 'treinta (30) SMMLV' },
      clauses: [added, second, first],
    },
    before.version,
  );
  expect(saved.status, saved.text).toBe(204);
  expect((await detail(id)).clauses.map(({ clause_key: key }) => key)).toEqual([
    'ct-com-003-01',
    'ct-com-003-02',
    null,
  ]);
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.findFirstOrThrow({ where: { entityId: id, action: 'contract.update' } }),
  );
  expect(audit.changes).toMatchObject({ form_fields: ['clausula_penal'] });
  expect(JSON.stringify(audit.changes)).not.toContain('treinta');
}

async function approve(id: string): Promise<void> {
  await step(sales, id, 'submit');
  const review = (await detail(id)).clauses.filter(({ origin }) => origin !== 'library');
  const { version } = await detail(id);
  const approved = await scenario
    .post(`/v1/contracts/${id}/actions/approve`, director.session, {
      reviewed_clause_ids: review.map((entry) => entry.id),
    })
    .set('If-Match', `"${String(version)}"`);
  expect(approved.status, approved.text).toBe(204);
}

it('el contrato oficial exige su ficha y sale en el Word publicado', async () => {
  const word = await rejectsIncomplete();
  const created = await create();
  expect(created.status, created.text).toBe(201);
  const { id } = createdResponseSchema.parse(created.body);
  const before = await detail(id);
  expect(before).toMatchObject({
    company_signer_id: director.id,
    particulars: PARTICULARS,
    template: { official: true },
  });
  await editDraft(id, before);
  await approve(id);
  await waitsForWord(id, word);
});

/** Si Calidad retira el Word, el PDF espera; al publicar otro, sale con el texto aprobado. */
async function waitsForWord(id: string, word: PublishedWord): Promise<void> {
  await scenario.db.withTenant({ tenantId: scenario.tenant.id, userId: word.author.id }, (tx) =>
    tx.docOutputTemplate.update({
      where: { id: word.output },
      data: { status: 'retired', retiredAt: scenario.clock.now() },
    }),
  );
  expect(await render()).toEqual([]);
  expect((await detail(id)).pdf.status).toBe('pending');
  await publishWordOutput(scenario, word.author, word.document, 'CT-COM-003');
  const [text = ''] = await render();
  expect(text).toContain('treinta (30) SMMLV');
  expect(text).toContain('Texto oficial ficticio de la primera cláusula.');
  expect(text).toContain('TERCERA: SEDE DE LAS REUNIONES');
  expect((await detail(id)).pdf.status).toBe('ready');
}
