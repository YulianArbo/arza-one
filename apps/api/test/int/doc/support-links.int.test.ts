import { downloadLinkResponseSchema } from '@arza/contracts';
import { describe, expect, it } from 'vitest';
import { v7 as uuidv7 } from 'uuid';

import { SUPPORT_LINKS } from '../audit/support/support-link-route-calls.js';
import { AccessScenario } from '../iam/support/access-scenario.js';

// Soportes abiertos desde su registro: un colega con el permiso del módulo lo abre aunque no lo haya
// subido; sin permiso recibe 403; con el mismo permiso en otra empresa, 404; y queda en la auditoría.

const s = new AccessScenario('soportes de los registros', 2_000);

async function linkEvents(correlationId: string) {
  return s.inTenant((tx) =>
    tx.auditEvent.findMany({ where: { correlationId, action: 'doc.file.download_link' } }),
  );
}

describe('soportes que se abren desde la pantalla de su registro', () => {
  it.each(Object.entries(SUPPORT_LINKS))('%s', async (_route, link) => {
    const path = await link.prepare(s);
    const colleague = await s.person('colega', [link.reader]);
    const correlationId = uuidv7();
    const opened = await s.post(path, colleague.session).set('X-Correlation-Id', correlationId);
    expect(opened.status, opened.text).toBe(200);
    expect(downloadLinkResponseSchema.parse(opened.body).url).toContain('http');
    expect(await linkEvents(correlationId)).toHaveLength(1);

    const outsider = await s.person('sin-permiso', [link.denied]);
    expect((await s.post(path, outsider.session)).status).toBe(403);

    const foreigner = await s.person('otra-empresa', [link.reader], {
      tenantId: s.otherTenant.id,
    });
    expect((await s.post(path, foreigner.session)).status).toBe(404);
  });
});

describe('casos que no abren nada', () => {
  it('un registro sin archivo, o de otro registro padre, responde 404', async () => {
    const finance = await s.person('finanzas-404', ['ADMIN_FINANCIERO']);
    const hr = await s.person('talento-404', ['TALENTO_HUMANO']);
    const path =
      await SUPPORT_LINKS['/v1/finance/invoices/{id}/credit-notes/{noteId}/download-link']?.prepare(
        s,
      );
    const noteId = path?.split('/').at(-2) ?? '';
    const moved = `/v1/finance/invoices/${uuidv7()}/credit-notes/${noteId}/download-link`;
    expect((await s.post(moved, finance.session)).status).toBe(404);

    const cited =
      await SUPPORT_LINKS[
        '/v1/hr/disciplinary-cases/{id}/documents/{document}/download-link'
      ]?.prepare(s);
    const decision = cited?.replace('citation', 'decision') ?? '';
    expect((await s.post(decision, hr.session)).status).toBe(404);
    expect((await s.post(decision.replace('decision', 'otro'), hr.session)).status).toBe(400);
  });

  it('quien solo ve sus autorizaciones no abre el soporte de las de otra persona', async () => {
    const path = await SUPPORT_LINKS['/v1/consents/{id}/evidence/download-link']?.prepare(s);
    const person = await s.person('colaborador-ajeno', ['COLABORADOR']);
    expect((await s.post(path ?? '', person.session)).status).toBe(404);
  });

  it('abrir un documento disciplinario también deja la consulta del caso', async () => {
    const path =
      await SUPPORT_LINKS[
        '/v1/hr/disciplinary-cases/{id}/documents/{document}/download-link'
      ]?.prepare(s);
    const hr = await s.person('talento-auditado', ['TALENTO_HUMANO']);
    const correlationId = uuidv7();
    await s.post(path ?? '', hr.session).set('X-Correlation-Id', correlationId);
    const events = await s.inTenant((tx) =>
      tx.auditEvent.findMany({ where: { correlationId, action: 'hr.disciplinary.read' } }),
    );
    expect(events).toHaveLength(1);
  });
});
