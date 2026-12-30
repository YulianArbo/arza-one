import { ID, LEADER } from './employee-record-ids';

// Las cinco secciones ficticias que se diligencian en la ficha.

const CHECKED = { verification: 'verified', verified_by: LEADER, verified_on: '2026-12-01' };
const IN_REVIEW = { verification: 'in_review', verified_by: null, verified_on: null };
const MISSING = { verification: 'missing_support', verified_by: null, verified_on: null };

const affiliated = {
  status: 'affiliated',
  entity: 'E1',
  affiliated_on: '2026-02-01',
  coverage_starts_on: '2026-02-02',
  justification: null,
  support_file_id: ID(6),
};
const pending = {
  ...affiliated,
  status: 'pending',
  entity: null,
  affiliated_on: null,
  coverage_starts_on: null,
  support_file_id: null,
};

export const RECORDS = {
  personal: {
    section: 'personal',
    version: 4,
    identity: {
      id_type: 'CC',
      id_type_label: 'Cédula de ciudadanía',
      id_number: '1000000001',
      first_name: 'Ana',
      last_name: 'Prueba Ficticia',
    },
    place: 'Barranquilla, Atlántico',
    data: {
      id_issued_on: '2010-05-04',
      id_issued_at: 'Barranquilla',
      birth_date: '1991-04-30',
      sex: 'F',
      nationality: 'Colombiana',
      address: 'Calle ficticia 1 # 2-3',
      municipality_code: '08001',
      personal_phone: '+57 300 000 0000',
      beneficiaries: [
        {
          name: 'Luis Ficticio',
          relationship: 'spouse',
          id_type: 'CC',
          id_number: '1000000002',
          birth_date: '1990-01-01',
        },
      ],
    },
    minors_hidden: false,
  },
  studies: {
    section: 'studies',
    version: 2,
    data: [
      {
        id: ID(10),
        level: 'technical',
        title: 'Técnico ficticio en sistemas',
        institution: 'Instituto ficticio',
        finished_on: '2015-12-01',
        hours: null,
        support_file_id: ID(6),
        ...IN_REVIEW,
      },
      {
        id: ID(11),
        level: 'course',
        title: 'Curso ficticio de alturas',
        institution: 'Centro ficticio',
        finished_on: '2026-03-01',
        hours: 40,
        support_file_id: null,
        ...MISSING,
      },
    ],
  },
  experience: {
    section: 'experience',
    version: 1,
    total_months: 86,
    data: [
      {
        id: ID(12),
        company: 'Empresa ficticia',
        position: 'Auxiliar',
        starts_on: '2016-01-01',
        ends_on: '2020-01-01',
        support_file_id: ID(6),
        ...CHECKED,
      },
      {
        id: ID(13),
        company: 'Comercial ficticia',
        position: 'Analista',
        starts_on: '2021-06-01',
        ends_on: '2025-12-31',
        support_file_id: null,
        ...MISSING,
      },
    ],
  },
  references: {
    section: 'references',
    version: 1,
    data: {
      references: [
        {
          id: ID(14),
          name: 'Luz Ficticia',
          type: 'work',
          relationship: 'Exjefe',
          phone: '+57 300 000 0004',
          checked_on: null,
          result: null,
          note: 'Llamar en la tarde',
          checked_by: null,
        },
      ],
      background: [
        {
          id: ID(15),
          source: 'police',
          checked_on: '2026-01-20',
          result: 'clear',
          note: null,
          checked_by: LEADER,
        },
      ],
    },
  },
  social_security: {
    section: 'social_security',
    version: 3,
    risk_problem: 'Registre la afiliación a la ARL antes del primer día de trabajo.',
    data: {
      health: { ...affiliated, special_regime: null },
      pension: { ...affiliated, pensioner: false },
      risk: { ...pending, risk_class: null, late_justification: null },
      family: affiliated,
      severance: pending,
      voluntary_plan: null,
    },
  },
};
