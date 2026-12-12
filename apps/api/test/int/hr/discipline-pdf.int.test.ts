import { expect, it, vi } from 'vitest';

import { renderDisciplinaryPdfs } from '../../../src/modules/hr/index.js';
import { systemClock } from '../../../src/platform/clock/clock.js';
import { samplePdf, storage } from '../doc/support/file-scenario.js';
import { AccessScenario } from '../iam/support/access-scenario.js';
import { tenantWorkerDatabase } from '../support/integration-database.js';
import {
  citation,
  fault,
  heardCase,
  openCase,
  REASONING,
  step,
} from './support/discipline-fixture.js';
import { availableFile, staffFixture, weekdayAfter } from './support/people-fixture.js';

const s = new AccessScenario('documentos del proceso disciplinario');
const NOTHING = { citations: 0, decisions: 0, reviews: 0, memos: 0 };

function jobs() {
  return { database: tenantWorkerDatabase(s.tenant.id), clock: systemClock, storage: storage() };
}

function row(id: string) {
  return s.inTenant((tx) => tx.hrDisciplinaryCase.findUniqueOrThrow({ where: { id } }));
}

it('descarta la citación vieja si se vuelve a citar durante la conversión', async () => {
  const staff = await staffFixture(s, 'documento-reemplazado');
  const id = await openCase(s, staff);
  const rule = await fault(s, staff.hr);
  const first = citation([rule], weekdayAfter(s, 12));
  expect((await step(s, staff.hr, id, 'cite', first)).status).toBe(204);
  const next = { ...first, hearing_place: 'Sala nueva de descargos' };
  const stale = await renderDisciplinaryPdfs({
    ...jobs(),
    convertHtml: async ({ index }) => {
      expect(index).not.toContain(next.hearing_place);
      expect((await step(s, staff.hr, id, 'cite', next)).status).toBe(204);
      return samplePdf('Citación reemplazada');
    },
  });
  expect(stale).toEqual(NOTHING);
  expect(await row(id)).toMatchObject({ citationPdfStatus: 'pending', citationFileId: null });
  const convertHtml = vi.fn(async ({ index }: { index: string }) => {
    expect(index).toContain(next.hearing_place);
    return Promise.resolve(samplePdf('Citación vigente'));
  });
  expect(await renderDisciplinaryPdfs({ ...jobs(), convertHtml })).toMatchObject({ citations: 1 });
  expect(await row(id)).toMatchObject({ citationPdfStatus: 'ready' });
  expect(await renderDisciplinaryPdfs({ ...jobs(), convertHtml })).toEqual(NOTHING);
  expect(convertHtml).toHaveBeenCalledTimes(1);
});

it.each([
  ['warning', 'llamado de atención escrito'],
  ['suspension', 'sin remuneración'],
] as const)(
  'la decisión %s se reintenta y genera su documento correcto',
  async (decision, text) => {
    const staff = await staffFixture(s, decision);
    const record = await availableFile(s, staff.hr);
    const { id, faultId } = await heardCase(s, staff, record);
    const suspension = { suspension_days: 2, suspension_starts_on: weekdayAfter(s, 14) };
    const decided = await step(s, staff.hr, id, 'decide', {
      decision,
      proven_fault_ids: [faultId],
      reasoning: REASONING,
      ...(decision === 'suspension' ? suspension : {}),
    });
    expect(decided.status, decided.text).toBe(204);
    const offline = vi.fn(() =>
      Promise.reject(new Error('Conversión temporalmente no disponible')),
    );
    await expect(renderDisciplinaryPdfs({ ...jobs(), convertHtml: offline })).rejects.toThrow(
      'Conversión temporalmente no disponible',
    );
    expect(await row(id)).toMatchObject({ decisionPdfStatus: 'pending', decisionFileId: null });
    const convertHtml = vi.fn(async ({ index }: { index: string }) => {
      expect(index).toContain(text);
      return Promise.resolve(samplePdf('Decisión válida'));
    });
    expect(await renderDisciplinaryPdfs({ ...jobs(), convertHtml })).toMatchObject({
      decisions: 1,
    });
    expect(await row(id)).toMatchObject({ decisionPdfStatus: 'ready' });
    expect(convertHtml).toHaveBeenCalledTimes(1);
  },
);
