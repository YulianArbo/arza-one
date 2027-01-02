import { beforeAll, describe, expect, it } from 'vitest';

import { documentIdentity, institutionalFrame } from '../../../src/modules/doc/index.js';
import type { Person } from '../iam/support/access-scenario.js';
import { RetentionScenario } from './support/retention-scenario.js';

// El encabezado y el pie de los PDF salen del Listado Maestro (B54, etapa 3).

const scenario = new RetentionScenario('identidad de documentos');
const UNKNOWN = { name: '—', position: '' };

async function nameOf(person: Person): Promise<string> {
  const user = await scenario.inTenant((tx) =>
    tx.user.findUniqueOrThrow({ where: { id: person.id } }),
  );
  return user.displayName ?? user.email;
}

/** Un documento elaborado, revisado, aprobado y publicado por cuatro pasos del trámite. */
async function published() {
  const author = await scenario.quality('elabora');
  const reviewer = await scenario.quality('revisa');
  const director = await scenario.director();
  const positionId = await scenario.positionWith([reviewer]);
  const id = await scenario.createDocument(author);
  await scenario.publishLatest(author, reviewer, id);
  const facts = await scenario.inTenant(async (tx) => ({
    document: await tx.docDocument.findUniqueOrThrow({ where: { id } }),
    position: await tx.position.findUniqueOrThrow({ where: { id: positionId } }),
  }));
  return { author, reviewer, director, code: facts.document.code, position: facts.position.name };
}

let flow: Awaited<ReturnType<typeof published>>;

beforeAll(async () => {
  await scenario.seed();
  flow = await published();
});

describe('un documento del Listado Maestro', () => {
  it('trae su tipo, proceso, versión, fecha y quién elaboró, revisó y aprobó', async () => {
    const printed = { code: flow.code, name: 'Nombre impreso', version: '99' };
    const identity = await scenario.inTenant((tx) => documentIdentity(tx, printed));
    expect(identity).toMatchObject({
      name: 'Nombre impreso',
      version: '00',
      type: 'Procedimiento',
    });
    expect(identity.process).toMatch(/\(SGC\)$/u);
    expect(identity.date).toMatch(/^\d{2}\/\d{2}\/\d{4}$/u);
    expect(identity.updated).toBe('—');
    expect(identity.prepared.name).toBe(await nameOf(flow.author));
    expect(identity.reviewed).toEqual({
      name: await nameOf(flow.reviewer),
      position: flow.position,
    });
    expect(identity.approved.name).toBe(await nameOf(flow.director));
  });

  it('el de la carga inicial lo responde quien ocupa el cargo más alto', async () => {
    await scenario.importedDocument(flow.author, 'RE-SGC-005', '03');
    const printed = { code: 'RE-SGC-005', name: 'Tabla', version: '01' };
    const identity = await scenario.inTenant((tx) => documentIdentity(tx, printed));
    expect(identity.version).toBe('03');
    expect(identity.prepared).toEqual(identity.approved);
    expect(identity.approved).toEqual({
      name: await nameOf(flow.reviewer),
      position: flow.position,
    });
  });
});

describe('lo que no está en el listado de la empresa', () => {
  it('conserva lo que dijo quien lo genera y deja lo demás en blanco', async () => {
    const printed = { code: 'FT-PRB-999', name: 'Sin listado', version: '01' };
    const identity = await scenario.inTenant((tx) => documentIdentity(tx, printed));
    expect(identity).toMatchObject({ version: '01', process: '—', date: '—', approved: UNKNOWN });
  });

  it('nunca toma los datos del documento de otra empresa', async () => {
    const printed = { code: flow.code, name: 'De otra empresa', version: '01' };
    const other = { tenantId: scenario.otherTenant.id, userId: null };
    const frame = await scenario.db.withTenant(other, (tx) =>
      institutionalFrame(tx, printed, 'R-1'),
    );
    expect(frame.header).toContain('Versión: <strong>01</strong>');
    expect(frame.footer).not.toContain(await nameOf(flow.author));
    expect(frame.footer).toContain('R-1');
  });
});
