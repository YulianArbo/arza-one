import { createHash, randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';

import { formDefinitionSchema } from '@arza/contracts';

import type { TenantTransaction } from '../../../../src/platform/database/tenant-context.js';
import { pdfFile, storage, type SampleFile } from '../../doc/support/file-scenario.js';
import { wordTemplate } from '../../doc/support/word-template.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';

// El recorrido comparte la empresa con otros módulos que renderizan todos los PDF pendientes.
// Al sembrar un archivo, guardar también sus bytes reales en Garage.
export async function storeFile(
  tx: TenantTransaction,
  tenantId: string,
  at: Date,
  sample: SampleFile,
): Promise<string> {
  const storageKey = `certificate-audit/${tenantId}/${randomUUID()}`;
  const object = { key: storageKey, contentType: sample.type, sizeBytes: sample.content.length };
  await storage().put(object, Readable.from([sample.content]));
  const file = await tx.file.create({
    data: {
      tenantId,
      storageKey,
      fileName: sample.name,
      mimeType: sample.type,
      sizeBytes: sample.content.length,
      scanStatus: 'available',
      scannedAt: at,
      sha256: createHash('sha256').update(sample.content).digest('hex'),
    },
  });
  return file.id;
}

export async function readyCertificate(
  scenario: AccessScenario,
  worker: Person,
  id: string,
  extra: {
    readonly past?: boolean;
    readonly delivery?: 'account' | 'email';
    readonly mailedAt?: Date;
    readonly linkTokenHash?: string;
    readonly linkExpiresAt?: Date;
  } = {},
): Promise<void> {
  const tenantId = scenario.tenant.id;
  const at = scenario.clock.now();
  await scenario.inTenant(async (tx) => {
    const recordId = await storedCertificate(tx, { tenantId, at, id });
    await tx.hrEmploymentCertificate.update({
      where: { id },
      data: {
        status: 'issued',
        recordId,
        code: 'CER-AUD-' + id.slice(-8),
        ...extra,
        decidedBy: worker.id,
        decidedAt: at,
      },
    });
  });
}

/** Números altos: no chocan con los que da el consecutivo de los documentos. */
let documentNumber = 9500;

/** Un documento oficial con su versión vigente: de ella se copia el Word. */
async function wordVersion(tx: TenantTransaction, tenantId: string, at: Date, file: string) {
  documentNumber += 1;
  const name = `Formatos de prueba ${String(documentNumber)}`;
  const folder = await tx.docFolder.create({ data: { tenantId, name } });
  const document = await tx.docDocument.create({
    data: {
      tenantId,
      folderId: folder.id,
      code: `DOC-2026-${String(documentNumber)}`,
      title: 'Formato de prueba',
      docType: 'FT',
      classification: 'internal',
      isControlled: false,
    },
  });
  return tx.docVersion.create({
    data: {
      tenantId,
      documentId: document.id,
      number: 1,
      versionLabel: '01',
      status: 'current',
      origin: 'import',
      sourceFileId: file,
      pdfFileId: await storeFile(tx, tenantId, at, pdfFile()),
      renderStatus: 'ready',
      title: 'Formato de prueba',
      classification: 'internal',
      changeSummary: 'Carga inicial',
      submittedAt: at,
      approvedAt: at,
      effectiveDate: at,
      publishedAt: at,
    },
  });
}

/** La plantilla de Word publicada con ese código, copiada de su documento oficial. */
export async function wordOutput(
  tx: TenantTransaction,
  tenantId: string,
  at: Date,
  code: string,
): Promise<string> {
  const sample = wordTemplate('Formato de prueba {numero} / {nombre}', `${code}.docx`);
  const file = await storeFile(tx, tenantId, at, sample);
  const version = await wordVersion(tx, tenantId, at, file);
  const output = await tx.docOutputTemplate.create({
    data: {
      tenantId,
      code,
      name: 'Formato de prueba',
      engine: 'docx',
      outputVersion: 1,
      status: 'published',
      fileId: file,
      sourceVersionId: version.id,
      publishedAt: at,
    },
  });
  return output.id;
}

async function certificateTemplate(tx: TenantTransaction, tenantId: string, at: Date) {
  const where = { code: 'FT-GTH-096', status: 'published' } as const;
  const existing = await tx.docFormTemplate.findFirst({ where });
  return (
    existing ??
    tx.docFormTemplate.create({
      data: {
        ...where,
        tenantId,
        outputTemplateId: await wordOutput(tx, tenantId, at, where.code),
        name: 'Certificado de prueba',
        formVersion: 1,
        fillMode: 'manual',
        classification: 'confidential',
        definition: formDefinitionSchema.parse({
          sections: [
            {
              key: 'datos',
              title: 'Datos',
              fields: [{ key: 'numero', label: 'Número', type: 'text' }],
            },
          ],
        }),
        publishedAt: at,
      },
    })
  );
}

/** Números altos: no chocan con los que da el consecutivo de los registros. */
let recordNumber = 9000;

async function storedCertificate(
  tx: TenantTransaction,
  input: { tenantId: string; at: Date; id: string },
): Promise<string> {
  const { tenantId, at, id } = input;
  const template = await certificateTemplate(tx, tenantId, at);
  const file = await storeFile(tx, tenantId, at, pdfFile());
  const record = await tx.docFormRecord.create({
    data: {
      tenantId,
      code: `FT-GTH-096-2026-${String((recordNumber += 1))}`,
      templateId: template.id,
      templateVersion: template.formVersion,
      data: {},
      classification: 'confidential',
      entityType: 'hr_employee_certificate',
      entityId: id,
      status: 'completed',
      completedAt: at,
      submittedAt: at,
      renderStatus: 'ready',
      pdfFileId: file,
    },
  });
  return record.id;
}
