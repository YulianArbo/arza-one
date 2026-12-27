import { describe, expect, it } from 'vitest';

import { contractFormFields, particularsProblems } from './contract-form.js';

const NDA = {
  calidad_contraparte: 'Proveedor',
  vigencia: 'dos (2) años',
  clausula_penal: 'veinte (20) SMMLV',
};

describe('ficha de los contratos oficiales', () => {
  it('acepta una ficha completa y señala cada dato que falta', () => {
    expect(particularsProblems('CT-COM-003', NDA)).toEqual({});
    expect(particularsProblems('CT-COM-003', { ...NDA, vigencia: ' ' })).toEqual({
      vigencia: 'Este dato es obligatorio.',
    });
  });

  it('solo admite las opciones de la lista', () => {
    const problems = particularsProblems('CT-COM-003', { ...NDA, calidad_contraparte: 'Otro' });
    expect(problems).toEqual({ calidad_contraparte: 'Elija una opción de la lista.' });
  });

  it('revisa fechas, números y dinero, y deja vacío lo opcional', () => {
    const values = { plazo_pago: '0', fecha_contrato_marco: '31/12/2026' };
    const problems = particularsProblems('OS-COM-001', values);
    expect(problems['plazo_pago']).toBe('Escriba un número entero mayor que cero.');
    expect(problems['fecha_contrato_marco']).toBe('Elija la fecha.');
    expect(problems).not.toHaveProperty('propiedad_intelectual');
    expect(particularsProblems('CT-FIN-001', { honorarios: '1.500.000' })['honorarios']).toMatch(
      /sin puntos de miles/u,
    );
  });

  it('un formato sin ficha no pide nada y ninguna clave se repite', () => {
    expect(contractFormFields('CT-XXX-999')).toEqual([]);
    for (const code of ['CT-COM-001', 'CT-COM-002', 'OS-COM-001', 'CT-GTH-002', 'CT-DG-001']) {
      const keys = contractFormFields(code).map(({ key }) => key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
