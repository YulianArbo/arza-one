import type { ApiRoutes } from './api-mock';

// El Reglamento Interno de Trabajo de «Mi perfil» simulado (ajuste del 20/12/2026): una versión
// vigente sin confirmar y el ajuste que ve Talento humano. Datos ficticios.

const DOCUMENT = {
  id: '01999a00-0000-7000-8000-00000000d201',
  code: 'RIT-001',
  title: 'Reglamento interno de trabajo',
};

export const WORK_RULES_API: ApiRoutes = {
  '/v1/hr/me/work-rules': {
    body: {
      document: DOCUMENT,
      version: {
        id: '01999a00-0000-7000-8000-00000000d202',
        label: '00',
        published_at: '2026-12-20T15:00:00.000Z',
        pdf_ready: true,
      },
      acknowledged_at: null,
    },
  },
  '/v1/hr/work-rules': { body: { document: DOCUMENT, version: 1 } },
};
