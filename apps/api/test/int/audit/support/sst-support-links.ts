import { availableFile } from '../../hr/support/people-fixture.js';
import { draftMaterial, publishedMaterial } from '../../sst/support/break-fixture.js';
import {
  ACCIDENT,
  at,
  put,
  quickReport,
  sstFixture,
  today,
} from '../../sst/support/sst-fixture.js';
import { created, type SupportLink } from './support-link.js';

// Soportes de Seguridad y salud en el trabajo. Datos ficticios.

export const SST_SUPPORT_LINKS: Record<string, SupportLink> = {
  '/v1/sst/work-plan/{id}/evidence/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'COMERCIAL',
    prepare: async (s) => {
      const f = await sstFixture(s, 'soporte-plan');
      const item = {
        year: Number(today(s).slice(0, 4)),
        activity: 'Simulacro de evacuación',
        responsible_id: f.sst.id,
        due_on: today(s),
      };
      const id = await created(s.post('/v1/sst/work-plan', f.sst.session, item));
      const body = { done_on: today(s), evidence_file_id: await availableFile(s, f.sst) };
      await at(s, `/v1/sst/work-plan/${id}/actions/complete`, f.sst, 1, body).expect(204);
      return `/v1/sst/work-plan/${id}/evidence/download-link`;
    },
  },
  '/v1/sst/me/breaks/materials/{id}/file/download-link': {
    reader: 'COLABORADOR',
    denied: 'COMERCIAL',
    prepare: async (s) => {
      const f = await sstFixture(s, 'soporte-pausa');
      const id = await publishedMaterial(s, f, { file_id: await availableFile(s, f.sst) });
      return `/v1/sst/me/breaks/materials/${id}/file/download-link`;
    },
  },
  '/v1/sst/breaks/materials/{id}/file/download-link': {
    reader: 'SST',
    denied: 'TALENTO_HUMANO',
    prepare: async (s) => {
      const f = await sstFixture(s, 'soporte-pausa-borrador');
      const id = await draftMaterial(s, f, { file_id: await availableFile(s, f.sst) });
      return `/v1/sst/breaks/materials/${id}/file/download-link`;
    },
  },
  '/v1/sst/standards-assessments/{year}/standards/{code}/evidence/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'COMERCIAL',
    prepare: async (s) => {
      const f = await sstFixture(s, 'soporte-estandar');
      // Un año que ninguna otra prueba evalúa: hay un registro por estándar y año.
      const path = '/v1/sst/standards-assessments/2024/standards/1.1.1';
      const current = await s.inTenant((tx) =>
        tx.sstStandardsAssessment.findFirst({ where: { year: 2024, standard: '1.1.1' } }),
      );
      const body = { result: 'meets', evidence_file_id: await availableFile(s, f.sst) };
      await put(s, path, f.sst, body, current?.version).expect(204);
      return `${path}/evidence/download-link`;
    },
  },
  '/v1/sst/unsafe-reports/{id}/photo/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'COMERCIAL',
    prepare: async (s) => {
      const f = await sstFixture(s, 'soporte-reporte');
      const id = await quickReport(s, f.worker, {
        kind: 'unsafe_condition',
        description: 'Cable suelto en el pasillo.',
        location: 'Pasillo',
        photo_file_id: await availableFile(s, f.worker),
      });
      return `/v1/sst/unsafe-reports/${id}/photo/download-link`;
    },
  },
  // Talento humano lee el incidente, pero su foto puede mostrar lesiones: solo la abre SST.
  '/v1/sst/incidents/{id}/photo/download-link': {
    reader: 'SST',
    denied: 'TALENTO_HUMANO',
    prepare: async (s) => {
      const f = await sstFixture(s, 'soporte-accidente');
      const photo = await availableFile(s, f.worker);
      const id = await quickReport(s, f.worker, { ...ACCIDENT, photo_file_id: photo });
      return `/v1/sst/incidents/${id}/photo/download-link`;
    },
  },
};
