import { describe, expect, it } from 'vitest';

import { memoBody, reviewBody, type ReviewDocument } from './disciplinary-followup.js';

// Textos del B51, E6.2: la respuesta a la impugnación dice quién la resuelve y que no agrava la
// sanción; el memorando dice que no es una sanción. El contenido va escapado.

const EMPLOYEE = { name: 'Persona <Ficticia>', document: 'CC 1000000001', position: 'Analista' };

const REVIEW: ReviewDocument = {
  company: 'Empresa Ficticia S.A.S.',
  code: 'DIS-2026-0001',
  reviewedOn: '18/12/2026',
  employee: EMPLOYEE,
  decidedOn: '11/12/2026',
  appealedOn: '14/12/2026',
  appealed: 'suspensión por 5 días.',
  reasons: 'No tuve en cuenta el permiso.\nAdjunto el correo.',
  evidence: ['correo-permiso.pdf'],
  reasoning: 'El correo prueba que el jefe autorizó la salida.',
  dismissal: false,
  outcome: 'modified',
  result: 'Se impone llamado de atención escrito.',
  signer: 'Directora <Ficticia>',
};

describe('respuesta a la impugnación', () => {
  it('cita la ley, los argumentos, las pruebas y lo que resuelve', () => {
    const html = reviewBody(REVIEW);
    expect(html).toContain('artículo 7 de la Ley 2466 de 2025');
    expect(html).toContain('una persona distinta de quien tomó la decisión');
    expect(html).toContain('<p>No tuve en cuenta el permiso.</p><p>Adjunto el correo.</p>');
    expect(html).toContain('correo-permiso.pdf');
    expect(html).toContain('imponer una sanción más leve. Se impone llamado de atención escrito.');
    expect(html).toContain('no agrava la sanción impugnada');
    expect(html).toContain('jurisdicción ordinaria laboral');
    expect(html).toContain('Dirección · Empresa Ficticia S.A.S.');
    expect(html).toContain('Mientras se resolvía, la sanción no se aplicó.');
  });

  it('el despido impugnado rige desde la notificación y su revocación reintegra', () => {
    const html = reviewBody({
      ...REVIEW,
      appealed: 'terminación del contrato con justa causa.',
      dismissal: true,
      outcome: 'revoked',
      result: '',
    });
    expect(html).toContain('La terminación produjo efectos desde su notificación.');
    expect(html).toContain('se le reintegra a su cargo');
    expect(html).not.toContain('la sanción no se aplicó');
  });

  it('confirma o revoca, y escapa el contenido', () => {
    expect(reviewBody({ ...REVIEW, outcome: 'confirmed' })).toContain(
      'Confirmar la decisión impugnada.',
    );
    const revoked = reviewBody({ ...REVIEW, outcome: 'revoked', result: '', evidence: [] });
    expect(revoked).toContain('Revocar la decisión impugnada y archivar el proceso');
    expect(revoked).toContain('No aportó pruebas nuevas.');
    expect(revoked).toContain('Directora &lt;Ficticia&gt;');
  });
});

describe('memorando de instrucción', () => {
  const html = memoBody({
    company: 'Empresa Ficticia S.A.S.',
    code: 'MEM-2026-0001',
    issuedOn: '10/12/2026',
    employee: EMPLOYEE,
    subject: 'Registro de horas <proyecto>',
    body: 'Registre sus horas cada viernes.',
    signer: 'Talento Ficticio',
  });

  it('dice que no es una sanción y cómo responder', () => {
    expect(html).toContain('artículo 23 del Código Sustantivo del Trabajo');
    expect(html).toContain('No es una sanción disciplinaria');
    expect(html).toContain('no cuenta como sanción anterior');
    expect(html).toContain('únicamente mediante el proceso disciplinario del artículo 115');
    expect(html).toContain('Mi espacio');
    expect(html).toContain('Recibí y leí este memorando.');
    expect(html).toContain('dos testigos dejan constancia');
  });

  it('escapa el asunto y la persona', () => {
    expect(html).toContain('Asunto: Registro de horas &lt;proyecto&gt;');
    expect(html).toContain('Persona &lt;Ficticia&gt;');
  });
});
