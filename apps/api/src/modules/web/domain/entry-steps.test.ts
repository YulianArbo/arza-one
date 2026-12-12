import { describe, expect, it } from 'vitest';

import { ENTRY_TRANSITIONS, lacksClientAuthorization, visibleFrom } from './entry-steps.js';

const NOW = new Date('2026-12-02T15:00:00.000Z');
const ID = '01900000-0000-7000-8000-000000000001';

describe('ciclo de proyectos y noticias', () => {
  it('solo se publica lo aprobado y solo se aprueba lo enviado a revisión', () => {
    expect(ENTRY_TRANSITIONS.publish.from).toEqual(['approved']);
    expect(ENTRY_TRANSITIONS.approve.from).toEqual(['in_review']);
  });

  it('una fecha futura programa la publicación; una pasada publica ya', () => {
    expect(visibleFrom(null, NOW)).toEqual(NOW);
    expect(visibleFrom('2026-12-01T00:00:00.000Z', NOW)).toEqual(NOW);
    expect(visibleFrom('2026-12-24T13:00:00.000Z', NOW).toISOString()).toBe(
      '2026-12-24T13:00:00.000Z',
    );
  });

  it('el proyecto de un cliente necesita la fecha y el documento de la autorización', () => {
    const none = { clientPartyId: null, clientAuthorizedOn: null, clientAuthorizationFileId: null };
    expect(lacksClientAuthorization(none)).toBe(false);
    expect(lacksClientAuthorization({ ...none, clientPartyId: ID })).toBe(true);
    const dated = { ...none, clientPartyId: ID, clientAuthorizedOn: NOW };
    expect(lacksClientAuthorization(dated)).toBe(true);
    expect(lacksClientAuthorization({ ...dated, clientAuthorizationFileId: ID })).toBe(false);
  });
});
