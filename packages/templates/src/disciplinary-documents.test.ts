import { describe, expect, it } from 'vitest';

import { citationBody, decisionBody } from './disciplinary-documents.js';

// Textos del proceso disciplinario (B51, E6.1): la citación trae todo lo que exige el artículo 115
// del CST y la decisión dice cómo impugnar; el contenido va escapado.

const EMPLOYEE = { name: 'Persona <Ficticia>', document: 'CC 1000000001', position: 'Analista' };
const FAULT = { article: 'Artículo 45, numeral 3', description: 'Llegar tarde sin justificación.' };

describe('citación a descargos', () => {
  const html = citationBody({
    company: 'Empresa Ficticia S.A.S.',
    code: 'DIS-2026-0001',
    citedOn: '10/12/2026',
    employee: EMPLOYEE,
    facts: 'Llegó tarde cinco veces.\nSegún el control de acceso.',
    faults: [FAULT],
    evidence: ['control-acceso.pdf'],
    sanctions: ['Llamado de atención'],
    defenseDays: 5,
    hearingOn: '21/12/2026',
    hearingTime: '09:30',
    hearingPlace: 'Sala de juntas',
    signer: 'Talento Ficticio',
  });

  it('incluye hechos, faltas, pruebas, sanciones, término y derechos', () => {
    expect(html).toContain('artículo 115 del Código Sustantivo del Trabajo');
    expect(html).toContain('Artículo 45, numeral 3: Llegar tarde sin justificación.');
    expect(html).toContain('control-acceso.pdf');
    expect(html).toContain('Llamado de atención');
    expect(html).toContain('5 días hábiles completos');
    expect(html).toContain('el 21/12/2026 a las 09:30, en Sala de juntas');
    expect(html).toContain('No declarar contra sí mismo');
    expect(html).toContain('ajustes razonables');
  });

  it('entrega copia de las pruebas y prevé la negativa a firmar', () => {
    expect(html).toContain('se le entrega copia de las pruebas listadas');
    expect(html).toContain('Recibí esta comunicación y copia de las pruebas listadas.');
    expect(html).toContain('dos testigos dejan constancia');
  });

  it('escapa el contenido', () => {
    expect(html).toContain('Persona &lt;Ficticia&gt;');
    expect(html).not.toContain('<Ficticia>');
  });
});

describe('decisión', () => {
  const base = {
    company: 'Empresa Ficticia S.A.S.',
    code: 'DIS-2026-0001',
    decidedOn: '22/12/2026',
    employee: EMPLOYEE,
    facts: 'Llegó tarde cinco veces.',
    citedOn: '10/12/2026',
    hearing: 'Rindió descargos verbales el 21/12/2026.',
    evidence: ['control-acceso.pdf'],
    proven: [FAULT],
    reasoning: 'El control de acceso prueba los retrasos.',
    outcome: 'Se impone llamado de atención escrito.',
    dismissal: false,
    archived: false,
    signer: 'Talento Ficticio',
  };

  it('motiva la sanción y dice cómo impugnar', () => {
    const html = decisionBody(base);
    expect(html).toContain('Se impone llamado de atención escrito.');
    expect(html).toContain('cinco (5) días hábiles');
    expect(html).not.toContain('artículo 62');
    expect(html).toContain('Mientras se resuelve, la sanción no se aplica.');
  });

  it('la terminación cita el parágrafo del artículo 62', () => {
    const html = decisionBody({ ...base, dismissal: true });
    expect(html).toContain('literal A del artículo 62');
    expect(html).toContain('no podrán alegarse motivos distintos');
    expect(html).toContain('La terminación produce efectos desde su notificación');
    expect(html).not.toContain('la sanción no se aplica');
  });

  it('el archivo no deja anotación ni sanción', () => {
    const html = decisionBody({ ...base, archived: true, proven: [] });
    expect(html).toContain('sin anotación alguna');
    expect(html).not.toContain('Impugnación');
  });
});
