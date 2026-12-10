import { createdResponseSchema, type SystemRoleCode } from '@arza/contracts';
import type request from 'supertest';
import { expect } from 'vitest';
import { v7 as uuidv7 } from 'uuid';

import { createdId, expenseBody, keyed, ledgerBasics } from '../../fin/support/ledger-steps.js';
import { candidateFixture } from '../../hr/support/candidate-fixture.js';
import { citedWithEvidence } from '../../hr/support/discipline-fixture.js';
import { availableFile, staffFixture } from '../../hr/support/people-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import { consentFor, organizationBody, personBody } from '../../party/support/party-scenario.js';
import {
  addQuote,
  approvedRequest,
  approvedTravel,
  purchaseTeam,
  supplier,
  travelExpense,
} from '../../purchase/support/purchase-steps.js';
import {
  ACCIDENT,
  at,
  put,
  quickReport,
  sstFixture,
  today,
} from '../../sst/support/sst-fixture.js';
import { day } from './contract-steps.js';
import { issued } from './finance-route-calls.js';

// Soportes que se abren desde la pantalla de su registro. Cada entrada prepara el registro con un
// archivo que subió otra persona y dice qué rol lo abre y cuál, aunque cercano, no puede. Sirve al
// recorrido de auditoría y a la prueba de permisos y aislamiento. Datos ficticios.

interface SupportLink {
  readonly reader: SystemRoleCode;
  readonly denied: SystemRoleCode;
  /** Ruta del enlace de descarga de un registro recién preparado. */
  readonly prepare: (s: AccessScenario) => Promise<string>;
}

async function created(test: request.Test): Promise<string> {
  const response = await test;
  expect(response.status, response.text).toBe(201);
  return createdResponseSchema.parse(response.body).id;
}

const FINANCE: Record<string, SupportLink> = {
  '/v1/finance/invoices/{id}/fiscal-document/download-link': {
    reader: 'CONTADOR',
    denied: 'LIDER_TECNICO',
    prepare: async (s) => {
      const { invoiceId } = await issued(s);
      return `/v1/finance/invoices/${invoiceId}/fiscal-document/download-link`;
    },
  },
  '/v1/finance/invoices/{id}/credit-notes/{noteId}/download-link': {
    reader: 'CONTADOR',
    denied: 'LIDER_TECNICO',
    prepare: async (s) => {
      const { finance, invoiceId } = await issued(s);
      const path = `/v1/finance/invoices/${invoiceId}/credit-notes`;
      const body = {
        reason: 'Ajuste ficticio de prueba',
        amount: '200.00',
        issue_date: day(s, 0),
        fiscal_number: `NC-${uuidv7().slice(-8)}`,
        fiscal_uuid: null,
        fiscal_file_id: await availableFile(s, finance),
      };
      return `${path}/${await createdId(keyed(s, finance, path, body))}/download-link`;
    },
  },
  '/v1/finance/invoices/{id}/payments/{paymentId}/download-link': {
    reader: 'CONTADOR',
    denied: 'LIDER_TECNICO',
    prepare: async (s) => {
      const { finance, invoiceId } = await issued(s);
      const path = `/v1/finance/invoices/${invoiceId}/payments`;
      const body = {
        paid_on: day(s, 0),
        amount: '100.00',
        method: 'Transferencia',
        reference: null,
        support_file_id: await availableFile(s, finance),
      };
      return `${path}/${await createdId(keyed(s, finance, path, body))}/download-link`;
    },
  },
  '/v1/finance/expenses/{id}/support/download-link': {
    reader: 'CONTADOR',
    denied: 'COMERCIAL',
    prepare: async (s) => {
      const { costCenterId } = await ledgerBasics(s);
      const owner = await s.person('gasto-soporte', ['COLABORADOR']);
      const body = await expenseBody(s, owner, costCenterId, day(s, 0));
      const id = await createdId(keyed(s, owner, '/v1/finance/expenses', body));
      return `/v1/finance/expenses/${id}/support/download-link`;
    },
  },
};

const PURCHASES: Record<string, SupportLink> = {
  '/v1/purchase-quotes/{id}/download-link': {
    reader: 'CALIDAD',
    denied: 'COMERCIAL',
    prepare: async (s) => {
      const team = await purchaseTeam(s, `soporte-${uuidv7().slice(-6)}`);
      const requestId = await approvedRequest(s, team, '100000.00');
      const quote = { supplierId: await supplier(s, team), amount: '95000.00' };
      return `/v1/purchase-quotes/${await addQuote(s, team, requestId, quote)}/download-link`;
    },
  },
  '/v1/travel-expenses/{id}/download-link': {
    reader: 'CALIDAD',
    denied: 'COMERCIAL',
    prepare: async (s) => {
      const team = await purchaseTeam(s, `viaje-${uuidv7().slice(-6)}`);
      const id = await travelExpense(s, team, await approvedTravel(s, team), '80000.00');
      return `/v1/travel-expenses/${id}/download-link`;
    },
  },
};

const SST: Record<string, SupportLink> = {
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

const PRIVACY: Record<string, SupportLink> = {
  '/v1/consents/{id}/evidence/download-link': {
    reader: 'OFICIAL_DATOS',
    denied: 'COMERCIAL',
    prepare: async (s) => {
      const sales = await s.person('autorizacion-soporte', ['COMERCIAL']);
      const evidence = { evidence_file_id: await availableFile(s, sales) };
      const body = { ...personBody(), consent: { ...(await consentFor(s)), ...evidence } };
      const partyId = await created(s.post('/v1/parties', sales.session, body));
      const consent = await s.inTenant((tx) =>
        tx.privacyConsent.findFirstOrThrow({ where: { partyId } }),
      );
      return `/v1/consents/${consent.id}/evidence/download-link`;
    },
  },
  '/v1/processors/{id}/contract/download-link': {
    reader: 'OFICIAL_DATOS',
    denied: 'DIRECCION',
    prepare: async (s) => {
      const sales = await s.person('encargado-tercero', ['COMERCIAL']);
      const officer = await s.person('encargado-soporte', ['OFICIAL_DATOS']);
      const body = {
        party_id: await created(s.post('/v1/parties', sales.session, organizationBody())),
        service: 'Nube',
        country: 'US',
        review_on: day(s, 60),
        contract_file_id: await availableFile(s, officer),
      };
      const id = await created(s.post('/v1/processors', officer.session, body));
      return `/v1/processors/${id}/contract/download-link`;
    },
  },
};

const HR: Record<string, SupportLink> = {
  '/v1/hr/candidates/{id}/resume/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'DIRECCION',
    prepare: async (s) => {
      const { id } = await candidateFixture(s);
      const resumeFileId = await availableFile(s, await s.person('hoja-de-vida', ['COLABORADOR']));
      await s.inTenant((tx) => tx.hrCandidate.update({ where: { id }, data: { resumeFileId } }));
      return `/v1/hr/candidates/${id}/resume/download-link`;
    },
  },
  '/v1/hr/leave-requests/{id}/support/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'COLABORADOR',
    prepare: async (s) => {
      const staff = await staffFixture(s, `soporte-ausencia-${uuidv7().slice(-6)}`);
      const body = {
        employee_id: staff.workerEmployeeId,
        type: 'INCAPACIDAD',
        starts_on: today(s),
        ends_on: today(s),
        support_file_id: await availableFile(s, staff.hr),
      };
      const id = await createdId(keyed(s, staff.hr, '/v1/hr/leave-requests', body));
      return `/v1/hr/leave-requests/${id}/support/download-link`;
    },
  },
  '/v1/hr/trainings/{id}/evidence/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'DIRECCION',
    prepare: async (s) => {
      const staff = await staffFixture(s, `soporte-formacion-${uuidv7().slice(-6)}`);
      const body = {
        title: 'Pausas activas',
        kind: 'training',
        scheduled_on: today(s),
        hours: 1,
        employee_ids: [staff.workerEmployeeId],
      };
      const id = await createdId(keyed(s, staff.hr, '/v1/hr/trainings', body));
      const attendance = [{ employee_id: staff.workerEmployeeId, attended: true, evaluation: 5 }];
      const held = { attendance, evidence_file_id: await availableFile(s, staff.hr) };
      await at(s, `/v1/hr/trainings/${id}/actions/attendance`, staff.hr, 1, held).expect(204);
      return `/v1/hr/trainings/${id}/evidence/download-link`;
    },
  },
  '/v1/hr/disciplinary-cases/{id}/documents/{document}/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'DIRECCION',
    prepare: async (s) => {
      const staff = await staffFixture(s, `soporte-descargos-${uuidv7().slice(-6)}`);
      const { id } = await citedWithEvidence(s, staff);
      return `/v1/hr/disciplinary-cases/${id}/documents/citation/download-link`;
    },
  },
  '/v1/hr/disciplinary-cases/{id}/evidence/{evidenceId}/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'DIRECCION',
    prepare: async (s) => {
      const staff = await staffFixture(s, `prueba-descargos-${uuidv7().slice(-6)}`);
      const { id, evidenceId } = await citedWithEvidence(s, staff);
      return `/v1/hr/disciplinary-cases/${id}/evidence/${evidenceId}/download-link`;
    },
  },
};

/** Ruta del OpenAPI → su registro de prueba y los roles que la abren o no. */
export const SUPPORT_LINKS: Readonly<Record<string, SupportLink>> = {
  ...FINANCE,
  ...PURCHASES,
  ...SST,
  ...PRIVACY,
  ...HR,
};

type RouteCall = (scenario: AccessScenario) => Promise<{ readonly test: request.Test }>;

/** Las mismas rutas para el recorrido de auditoría. */
export const SUPPORT_LINK_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = Object.fromEntries(
  Object.entries(SUPPORT_LINKS).map(([route, link]): [string, RouteCall] => [
    `POST ${route}`,
    async (s) => {
      const path = await link.prepare(s);
      const colleague = await s.person('abre-soporte', [link.reader]);
      return { test: s.post(path, colleague.session) };
    },
  ]),
);
