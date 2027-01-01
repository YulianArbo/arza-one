import PizZip from 'pizzip';
import { describe, expect, it } from 'vitest';

import { columnName } from './excel-cells.js';
import { excelReport, type ExcelReport } from './excel-report.js';

const REPORT: ExcelReport = {
  title: 'Libro de caja menor',
  process: 'Finanzas',
  code: 'RE-FIN-008',
  version: { label: '00', date: '13/11/2026' },
  companyName: 'Empresa & Hijos S.A.S.',
  filters: 'del 01/12/2026 al 31/12/2026',
  generatedBy: 'María Peña',
  generatedAt: '26/12/2026 10:30',
  columns: [
    { header: 'Fecha', kind: 'date' },
    { header: 'Registrado', kind: 'datetime' },
    { header: 'Concepto' },
    { header: 'Valor', kind: 'money' },
    { header: 'Avance', kind: 'percent' },
  ],
  rows: [
    ['2026-12-01', '2026-12-01T17:00:00.000Z', 'Papelería #1 ñandú\u0007', '1250.50', '19'],
    ['2026-12-02', null, '=2+3', '-10.00', null],
  ],
  totals: [null, null, null, '1240.50', null],
};

function partsOf(report: ExcelReport) {
  const zip = new PizZip(excelReport(report));
  return { zip, sheet: zip.file('xl/worksheets/sheet1.xml')?.asText() ?? '' };
}

describe('reporte de Excel institucional', () => {
  it('lleva logo, código, proceso, versión, filtros y la leyenda del SGC', () => {
    const { zip, sheet } = partsOf(REPORT);
    expect(zip.file('xl/media/logo.png')).not.toBeNull();
    for (const text of [
      'LIBRO DE CAJA MENOR',
      'RE-FIN-008',
      'Versión: 00',
      'Vigente desde: 13/11/2026',
      'Filtros: del 01/12/2026 al 31/12/2026',
      'María Peña',
      'copia no controlada',
    ]) {
      expect(sheet).toContain(text);
    }
  });

  it('conserva tildes y signos, y guarda fechas y valores como números', () => {
    const { sheet } = partsOf(REPORT);
    expect(sheet).toContain('Papelería #1 ñandú</t>');
    expect(sheet).toContain('<v>46357</v>');
    expect(sheet).toContain('<v>46357.5</v>');
    expect(sheet).toContain('<v>1250.50</v>');
    expect(sheet).toContain('<v>1240.50</v>');
  });

  it('pone las partes de debajo de la tabla sin montarlas sobre la leyenda', () => {
    const sections = [{ title: 'Resultados', lines: [['Cobertura', '=50 %']] as const }];
    const { sheet } = partsOf({ ...REPORT, sections });
    expect(sheet).toContain('Resultados');
    expect(sheet).toContain('=50 %</t>');
    const rows = [...sheet.matchAll(/<row r="(\d+)"/gu)].map((match) => Number(match[1]));
    expect(rows).toEqual([...new Set(rows)].sort((a, b) => a - b));
    expect(partsOf({ ...REPORT, sections: [] }).sheet).toBe(partsOf(REPORT).sheet);
  });

  it('una fórmula escrita por una persona queda como texto', () => {
    const { sheet } = partsOf(REPORT);
    expect(sheet).toContain('=2+3</t>');
    expect(sheet).not.toContain('<f>');
  });
});

describe('casos límite', () => {
  it('sin código asignado y sin filas sigue siendo un archivo válido', () => {
    const { totals, ...untotaled } = REPORT;
    expect(totals).toBeDefined();
    const { sheet } = partsOf({ ...untotaled, code: null, version: null, rows: [] });
    expect(sheet).toContain('Código por asignar');
    expect(sheet).toContain('Versión: por asignar');
  });

  it('nombra las columnas después de la Z', () => {
    expect([columnName(0), columnName(25), columnName(26), columnName(52)]).toEqual([
      'A',
      'Z',
      'AA',
      'BA',
    ]);
  });
});
