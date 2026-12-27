import { REPORT_MAX_ROWS } from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  dateFilter,
  monthText,
  rangeText,
  reportColumns,
  reportFile,
  type ReportActor,
} from './report-files.js';

describe('reportes en Excel (B52, etapa 6)', () => {
  it('con más filas de las que caben pide acotar los filtros, sin tocar la base', async () => {
    const rows = Array.from({ length: REPORT_MAX_ROWS + 1 }, () => ['x']);
    const actor = { principal: { tenantId: 't', userId: 'u' } } as ReportActor;
    await expect(
      reportFile({} as TenantTransaction, actor, {
        key: 'expenses',
        filters: '',
        table: { columns: [{ header: 'Dato' }], rows },
      }),
    ).rejects.toMatchObject({ code: 'REPORT_TOO_LARGE' });
  });

  it('dice los filtros en palabras', () => {
    expect(rangeText({})).toBe('todas las fechas');
    expect(rangeText({ from: '2026-12-01', to: '2026-12-31' })).toBe(
      'desde el 01/12/2026 hasta el 31/12/2026',
    );
    expect(monthText('2026-12')).toBe('diciembre de 2026');
    expect(dateFilter({ to: '2026-12-31' })).toEqual({ lte: new Date('2026-12-31T00:00:00Z') });
  });

  it('las columnas sin tipo son de texto', () => {
    expect(reportColumns(['Fecha', 'Nombre'], { Fecha: 'date' })).toEqual([
      { header: 'Fecha', kind: 'date' },
      { header: 'Nombre', kind: 'text' },
    ]);
  });
});
