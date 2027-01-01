import { MY_SPACE } from '../../src/features/hr/hr-b36-fixtures';
import { INTERNAL_SESSION, type ApiRoutes } from './api-mock';

// «Mi perfil» simulado de quien es colaborador. Datos ficticios.

/** Estado del segundo factor que muestra Mi perfil desde B09. */
export const MFA = {
  required: true,
  enabled: true,
  confirmed_at: null,
  recovery_codes_remaining: 10,
};

export const ME = {
  ...INTERNAL_SESSION.user,
  last_login_at: '2026-10-09T20:15:00.000Z',
  password_changed_at: null,
  has_photo: false,
  account_number: 'U-0001',
};

function choiceCatalog(key: string, code: string, label: string) {
  return {
    body: {
      key,
      name: key,
      description: null,
      item_count: 1,
      items: [{ id: ME.id, code, label, sort_order: 0, is_active: true, version: 1 }],
    },
  };
}

export const LABOR_PROFILE_API: ApiRoutes = {
  '/v1/me': { body: ME },
  '/v1/me/mfa': { body: MFA },
  '/v1/hr/me': { body: MY_SPACE },
  '/v1/hr/me/change-requests': { body: { data: [] } },
  '/v1/hr/me/internal-trainings': { body: { data: [] } },
  '/v1/catalogs/identification_types': choiceCatalog('identification_types', 'CC', 'Cédula'),
  '/v1/catalogs/banks': choiceCatalog('banks', 'BANCOLOMBIA', 'Bancolombia'),
  '/v1/hr/me/certificates': { body: { data: [] } },
  '/v1/hr/me/file': {
    body: {
      data: [
        {
          item: 'resume',
          number: 3,
          section: 'identification',
          label: 'Hoja de vida',
          status: 'in_review',
          rejection_reason: null,
          version: 2,
          can_submit: true,
          own_support: true,
        },
      ],
    },
  },
  '/v1/hr/me/contact': {
    body: {
      version: 1,
      contact: {
        personal_email: 'demo@ejemplo.test',
        personal_phone: null,
        address: null,
        emergency_contact: null,
        relatives: [],
      },
    },
  },
};
