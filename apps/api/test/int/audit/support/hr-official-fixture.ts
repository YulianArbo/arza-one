import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { pdfFile } from '../../doc/support/file-scenario.js';
import { LABOR_FORMS } from '../../../../src/modules/doc/domain/labor-contract-forms.js';
import { storeFile, wordOutput } from './hr-certificate-fixture.js';

// Los formatos oficiales de contratos y otrosíes (B52, etapa 4), ya publicados con su Word y con el
// PDF listo, guardados directamente: el flujo de Calidad se prueba en sus propias pruebas.

/**
 * El formato publicado con su Word; devuelve la versión que usan los registros. No siembra los demás
 * formatos: publicar la lista de verificación documental cambiaría el resto del recorrido.
 */
export async function officialForm(
  scenario: AccessScenario,
  code: string,
): Promise<{ readonly id: string; readonly formVersion: number }> {
  const tenantId = scenario.tenant.id;
  const at = scenario.clock.now();
  const form = LABOR_FORMS.find(({ template }) => template.code === code);
  if (form === undefined) throw new Error(`Falta el formato ${code}.`);
  const { name, definition, layout, classification, entity_type: entityType } = form.template;
  return scenario.inTenant(
    async (tx) =>
      (await tx.docFormTemplate.findFirst({ where: { code, status: 'published' } })) ??
      tx.docFormTemplate.create({
        data: {
          tenantId,
          code,
          name,
          formVersion: 1,
          status: 'published',
          fillMode: form.fillMode,
          definition: { ...definition },
          layout: { ...layout },
          classification,
          entityType,
          outputTemplateId: await wordOutput(tx, tenantId, at, code),
          publishedAt: at,
        },
      }),
  );
}

let recordNumber = 9000;

/** Un registro del formato con su PDF listo para revisar. */
export async function readyRecord(
  scenario: AccessScenario,
  person: Person,
  entity: { readonly type: string; readonly id: string; readonly code: string },
): Promise<string> {
  const template = await officialForm(scenario, entity.code);
  const tenantId = scenario.tenant.id;
  const at = scenario.clock.now();
  recordNumber += 1;
  const record = await scenario.db.withTenant({ tenantId, userId: person.id }, async (tx) =>
    tx.docFormRecord.create({
      data: {
        tenantId,
        code: `${entity.code}-2026-${String(recordNumber)}`,
        templateId: template.id,
        templateVersion: template.formVersion,
        data: {},
        classification: 'confidential',
        entityType: entity.type,
        entityId: entity.id,
        status: 'completed',
        completedAt: at,
        submittedAt: at,
        renderStatus: 'ready',
        pdfFileId: await storeFile(tx, tenantId, at, pdfFile()),
      },
    }),
  );
  return record.id;
}
