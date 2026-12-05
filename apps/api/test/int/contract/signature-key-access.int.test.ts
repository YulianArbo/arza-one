import { describe, expect, it } from 'vitest';

import { sealSignatureChains } from '../../../src/modules/contract/application/signature-chain-seals.js';
import { tenantScope } from '../iam/support/iam-fixtures.js';
import { makeLegacy, purgeTenant } from './support/signature-key-steps.js';
import { SignatureScenario } from './support/signature-scenario.js';

// Llave de la firma electrónica (B50, ADR-030): permiso denegado, aislamiento entre empresas y
// eliminación de empresas para los sellos de las cadenas. Datos ficticios.

const scenario = new SignatureScenario('firma llave acceso');
/** Empresa que se elimina al final, con una cadena sellada. */
const doomed = new SignatureScenario('firma llave eliminada');
const ENVELOPES = '/v1/signature-envelopes';

describe('permiso denegado', () => {
  it('sin el permiso de ver evidencias no se recibe la protección de la cadena', async () => {
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    // Un Colaborador responsable del contrato ve sus procesos, pero no las evidencias.
    const worker = await scenario.person('colaborador-llave', ['COLABORADOR']);
    await tenantScope(
      scenario.db,
      scenario.tenant.id,
    )((tx) =>
      tx.ctrContract.update({
        where: { id: prepared.contractId },
        data: { responsibleId: worker.id },
      }),
    );
    const path = `${ENVELOPES}?source=contract&source_id=${prepared.contractId}`;
    const response = await scenario.get(path, worker.session);
    expect(response.status, response.text).toBe(200);
    const items = (response.body as { items: { chain_protection: unknown }[] }).items;
    expect(items[0]?.chain_protection).toBeNull();
  });
});

describe('aislamiento entre empresas', () => {
  it('otra empresa no ve los sellos de esta; nadie los cambia ni los borra', async () => {
    const prepared = await scenario.sentEnvelope(await scenario.sales());
    await makeLegacy(scenario.tenant.id, prepared.envelopeId);
    await sealSignatureChains(scenario.db, scenario.clock);
    const foreign = await tenantScope(
      scenario.db,
      scenario.otherTenant.id,
    )((tx) => tx.sigChainSeal.findMany({ where: { envelopeId: prepared.envelopeId } }));
    expect(foreign).toEqual([]);
    const scope = tenantScope(scenario.db, scenario.tenant.id);
    const where = { envelopeId: prepared.envelopeId };
    await expect(
      scope((tx) => tx.sigChainSeal.updateMany({ where, data: { mac: 'c'.repeat(64) } })),
    ).rejects.toThrow();
    await expect(scope((tx) => tx.sigChainSeal.deleteMany({ where }))).rejects.toThrow();
    const intruder = scope((tx) =>
      tx.sigChainSeal.create({
        data: {
          tenantId: scenario.otherTenant.id,
          envelopeId: prepared.envelopeId,
          eventCount: 1,
          lastEventHash: 'a'.repeat(64),
          keyId: '0'.repeat(16),
          mac: 'b'.repeat(64),
          sealedAt: scenario.clock.now(),
        },
      }),
    );
    await expect(intruder).rejects.toThrow();
  });
});

describe('eliminación de la empresa', () => {
  it('borrar una empresa borra también los sellos de sus cadenas', async () => {
    const prepared = await doomed.sentEnvelope(await doomed.sales());
    // Una cadena anterior al bloque en la empresa que se elimina, para que tenga sello.
    await makeLegacy(doomed.tenant.id, prepared.envelopeId);
    await sealSignatureChains(doomed.db, doomed.clock);
    const scope = tenantScope(doomed.db, doomed.tenant.id);
    const count = (): Promise<number> =>
      scope((tx) => tx.sigChainSeal.count({ where: { envelopeId: prepared.envelopeId } }));
    expect(await count()).toBe(1);

    // Las áreas de la empresa de prueba quedan sin cargo responsable: este caso revisa los sellos;
    // la eliminación con la estructura completa la revisa tenant-purge.int.test.ts.
    await scope((tx) => tx.orgUnit.updateMany({ data: { ownerPositionId: null } }));
    expect(await purgeTenant(scenario, doomed, prepared.director)).toBe('closed');
    expect(await count()).toBe(0);
  });
});
