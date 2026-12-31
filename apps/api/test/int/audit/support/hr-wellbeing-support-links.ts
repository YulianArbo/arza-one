import { v7 as uuidv7 } from 'uuid';

import { staffFixture, type Staff } from '../../hr/support/people-fixture.js';
import {
  agreementOf,
  availableImage,
  day,
  idOf,
  keyedPost,
  ME,
  partnerFor,
  postBody,
  withCertificate,
} from '../../hr/support/wellbeing-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import type { SupportLink } from './support-link.js';

// Archivos de bienestar y formación (B53, paso 3).

const staffOf = async (s: AccessScenario, label: string): Promise<Staff> =>
  staffFixture(s, `${label}-${uuidv7().slice(-6)}`);

async function postWithImage(s: AccessScenario): Promise<string> {
  const staff = await staffOf(s, 'soporte-cartelera');
  const image = { image_file_id: await availableImage(s, staff.hr) };
  return idOf(keyedPost(s, staff.hr, '/v1/hr/board-posts', postBody(s, image)));
}

export const HR_WELLBEING_SUPPORT_LINKS: Record<string, SupportLink> = {
  '/v1/hr/board-posts/{id}/image/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'DIRECCION',
    prepare: async (s) => `/v1/hr/board-posts/${await postWithImage(s)}/image/download-link`,
  },
  '/v1/hr/me/wellbeing/board/{id}/image/download-link': {
    reader: 'COLABORADOR',
    denied: 'CLIENTE_USUARIO',
    prepare: async (s) => `${ME}/board/${await postWithImage(s)}/image/download-link`,
  },
  '/v1/hr/training-partners/{id}/agreement/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'DIRECCION',
    prepare: async (s) => {
      const staff = await staffOf(s, 'soporte-convenio');
      const agreement = await agreementOf(s, staff.hr, day(s, 30));
      const id = await partnerFor(s, staff, agreement);
      return `/v1/hr/training-partners/${id}/agreement/download-link`;
    },
  },
  '/v1/hr/course-enrollments/{id}/certificate/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'DIRECCION',
    prepare: async (s) => {
      const id = await withCertificate(s, await staffOf(s, 'soporte-certificado'));
      return `/v1/hr/course-enrollments/${id}/certificate/download-link`;
    },
  },
};
