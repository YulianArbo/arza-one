import type request from 'supertest';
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
import { at, today } from '../../sst/support/sst-fixture.js';
import { day } from './contract-steps.js';
import { issued } from './finance-route-calls.js';
import { HR_INTERNAL_TRAINING_LINKS } from './hr-internal-training-route-calls.js';
import { HR_WELLBEING_SUPPORT_LINKS } from './hr-wellbeing-support-links.js';
import { SST_SUPPORT_LINKS } from './sst-support-links.js';
import { created, type SupportLink } from './support-link.js';

// Soportes que se abren desde la pantalla de su registro. Cada entrada prepara el registro con un
// archivo que subió otra persona y dice qué rol lo abre y cuál, aunque cercano, no puede. Sirve al
// recorrido de auditoría y a la prueba de permisos y aislamiento. Datos ficticios.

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
  ...SST_SUPPORT_LINKS,
  ...PRIVACY,
  ...HR,
  ...HR_WELLBEING_SUPPORT_LINKS,
  ...HR_INTERNAL_TRAINING_LINKS,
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
