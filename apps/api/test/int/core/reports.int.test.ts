import { REPORTS, reportDownloadsResponseSchema, type ReportKey } from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import { auditActions, errorCode } from '../iam/support/iam-fixtures.js';
import { day } from '../audit/support/contract-steps.js';
import {
  FIN,
  createdId,
  expenseBody,
  keyed,
  ledgerBasics,
  monthsBefore,
  movementBody,
  versioned,
} from '../fin/support/ledger-steps.js';
import { staffFixture } from '../hr/support/people-fixture.js';
import { excelOf } from '../support/excel-steps.js';

// Reportes en Excel (B52, etapa 6): contenido con el formato institucional, historial de descargas,
// permiso denegado y aislamiento entre empresas. Datos ficticios.

const s = new AccessScenario('reportes en excel');

function report(person: Person, name: string, body: object = {}) {
  return s.post(`/v1/reports/${name}/export`, person.session, body);
}

async function history(person: Person, key: ReportKey) {
  const response = await s.get(`/v1/reports/${key}/downloads`, person.session);
  expect(response.status, response.text).toBe(200);
  return reportDownloadsResponseSchema.parse(response.body);
}

/** Un gasto aprobado y uno por decidir en el día dado. */
async function expenses(finance: Person, approver: Person, date: string): Promise<void> {
  const { costCenterId } = await ledgerBasics(s);
  const body = await expenseBody(s, finance, costCenterId, date, '120000.50');
  const approved = await createdId(
    keyed(s, finance, `${FIN}/expenses`, { ...body, description: 'Señalización año #1 & más' }),
  );
  await versioned(s.post(`${FIN}/expenses/${approved}/approval`, approver.session), 1).expect(204);
  const pending = await expenseBody(s, finance, costCenterId, date, '999.00');
  await createdId(keyed(s, finance, `${FIN}/expenses`, pending));
}

describe('reportes de Finanzas', () => {
  it('el de gastos conserva eñes, tildes y #, suma lo aprobado y deja historial', async () => {
    const finance = await s.person('finanzas', ['ADMIN_FINANCIERO']);
    const approver = await s.person('aprobador', ['ADMIN_FINANCIERO']);
    const date = day(s, -3);
    await expenses(finance, approver, date);
    const file = await excelOf(report(finance, 'expenses', { from: date, to: date }));
    expect(file.fileName).toMatch(/^gastos-\d{4}-\d{2}-\d{2}\.xlsx$/u);
    expect(file.text).toContain('Código por asignar');
    expect(file.text).toContain('Señalización año #1 & más');
    expect(file.rows.find((row) => row[0] === 'Total')?.at(-1)).toBe('120000.50');

    await excelOf(report(approver, 'expenses'));
    await excelOf(report(finance, 'expenses'));
    const downloads = await history(finance, 'expenses');
    expect(downloads.total).toBe(3);
    expect(downloads.by_person.map(({ count }) => count)).toEqual([2, 1]);
    expect(downloads.data.map(({ row_count }) => row_count)).toEqual([2, 2, 2]);
    expect(downloads.data.at(-1)?.filters).toMatch(/^desde el \d{2}\/\d{2}\/\d{4} hasta el /u);
    expect(await auditActions(s.db, s.tenant.id, downloads.data[0]?.id ?? '')).toEqual([
      'core.report.export:success',
    ]);
  });
});

/** Un gasto de un proveedor, sin centro ni rubro conocidos, y un proyecto sin contrato. */
async function incompleteRecords(mark: string, today: Date): Promise<void> {
  const tenantId = s.tenant.id;
  await s.inTenant(async (tx) => {
    const { id: partyId } = await tx.party.create({
      data: { tenantId, kind: 'organization', legalName: `Tercero ${mark}`, status: 'prospect' },
    });
    await tx.finExpense.create({
      data: {
        tenantId,
        code: `GAS-${mark}`,
        costCenterId: crypto.randomUUID(),
        supplierId: partyId,
        expenseDate: today,
        amount: '10.00',
        category: 'SIN_LISTA',
        description: 'Gasto ficticio',
        supportFileId: crypto.randomUUID(),
        requestKey: crypto.randomUUID(),
      },
    });
    await tx.prjProject.create({
      data: {
        tenantId,
        code: `PRY-1999-${mark}`,
        partyId,
        name: 'Proyecto ficticio',
        type: 'other',
        otherDetail: 'Tipo propio',
        methodology: 'kanban',
        startsOn: today,
        endsOn: today,
        budgetHours: '1.0',
        managerId: crypto.randomUUID(),
      },
    });
  });
}

describe('registros con datos faltantes', () => {
  it('un gasto y un proyecto sin todos sus datos también salen', async () => {
    const finance = await s.person('faltantes', ['ADMIN_FINANCIERO']);
    const director = await s.person('faltantes-direccion', ['DIRECCION']);
    const mark = String(Date.now()).slice(-8);
    await incompleteRecords(mark, new Date(`${day(s, 0)}T00:00:00.000Z`));
    const spent = await excelOf(report(finance, 'expenses'));
    expect(spent.text).toContain(`GAS-${mark}|Tercero ${mark}`);
    expect(spent.text).toContain('SIN_LISTA');
    const projects = await excelOf(report(director, 'projects'));
    expect(projects.text).toContain(`Tercero ${mark}||Tipo propio`);
  });
});

describe('libro de caja menor', () => {
  it('el libro de caja menor lleva su código oficial, entradas, salidas y saldo', async () => {
    const finance = await s.person('caja', ['ADMIN_FINANCIERO']);
    const { costCenterId } = await ledgerBasics(s);
    const path = `${FIN}/petty-cash/movements`;
    const date = day(s, -2);
    await createdId(keyed(s, finance, path, movementBody('opening', '400000.00', date)));
    const voucher = movementBody('voucher', '35000.25', date, costCenterId);
    await createdId(keyed(s, finance, path, voucher));
    const file = await excelOf(report(finance, 'petty-cash'));
    expect(file.fileName).toMatch(/^RE-FIN-008-libro-de-caja-menor-/u);
    expect(file.rows.find((row) => row[0] === 'Total')?.slice(-3)).toEqual([
      '400000.00',
      '35000.25',
      '364999.75',
    ]);
  });
});

describe('reportes de Finanzas por año', () => {
  it('las conciliaciones, los costos y el presupuesto salen por año', async () => {
    const finance = await s.person('anuales', ['ADMIN_FINANCIERO']);
    const account = {
      account: 'Cuenta ficticia 1',
      period: '2025-02',
      book_balance: '100.00',
      bank_balance: '90.00',
      differences: [{ description: 'Comisión', amount: '-10.00' }],
    };
    await createdId(s.post(`${FIN}/bank-reconciliations`, finance.session, account));
    const book = await excelOf(report(finance, 'reconciliations', { year: 2025 }));
    expect(book.text).toContain('Cuenta ficticia 1|100.00|90.00|Comisión: -10.00|');
    for (const name of ['costs', 'budget']) {
      const file = await excelOf(report(finance, name, { year: 2025 }));
      expect(file.text).toContain('Filtros: año 2025');
    }
  });

  it('un rango al revés, un mes o un reporte que no existe no son válidos', async () => {
    const finance = await s.person('invalidos', ['ADMIN_FINANCIERO']);
    const range = { from: '2026-10-10', to: '2026-10-01' };
    expect((await report(finance, 'income', range)).status).toBe(422);
    expect((await report(finance, 'accounting', { period: '2026-13' })).status).toBe(422);
    expect((await s.get('/v1/reports/balance/downloads', finance.session)).status).toBe(422);
  });
});

describe('reportes de Talento Humano', () => {
  it('el personal activo sale sin salario ni datos personales de contacto', async () => {
    const staff = await staffFixture(s, 'personal');
    const director = await s.person('personal-direccion', ['DIRECCION']);
    for (const person of [staff.hr, director]) {
      const file = await excelOf(report(person, 'staff'));
      expect(file.text).toContain('Analista de prueba');
      expect(file.rows[5]?.join(' ')).not.toMatch(/salario|teléfono|dirección|eps/iu);
    }
    const contracts = await excelOf(report(staff.hr, 'labor-contracts'));
    expect(contracts.text).toContain('Contrato');
  });

  it('la nómina exige el mes cerrado y el archivo CSV queda en el mismo historial', async () => {
    const hr = await s.person('nomina', ['TALENTO_HUMANO']);
    const period = monthsBefore(day(s, 0), 3);
    expect((await report(hr, 'payroll', { period })).status).toBe(409);
    const close = { period, confirm: true };
    await s.post('/v1/hr/payroll-novelties/close-period', hr.session, close).expect(204);
    await excelOf(report(hr, 'payroll', { period }));
    const csv = `/v1/hr/payroll-novelties/periods/${period}/export`;
    expect((await s.post(csv, hr.session)).status).toBe(200);
    const { data } = await history(hr, 'payroll');
    expect(data.map(({ format }) => format)).toEqual(['csv', 'xlsx']);
  });
});

describe('permiso denegado y aislamiento', () => {
  it('un colaborador no descarga ni ve el historial de los reportes de la empresa', async () => {
    const worker = await s.person('colaborador', ['COLABORADOR']);
    for (const [key, { path, permission }] of Object.entries(REPORTS)) {
      // Sus activos, sus contratos y el informe de lo que él cargó sí los ve, pero solo los propios.
      const own = ['asset.read', 'contract.read', 'hr.employee.read'];
      if (own.includes(permission)) continue;
      const denied = await s.post(path, worker.session);
      expect(errorCode(denied), path).toBe('PERMISSION_DENIED');
      const downloads = await s.get(`/v1/reports/${key}/downloads`, worker.session);
      expect(downloads.status, key).toBe(403);
    }
  });

  it('Finanzas no descarga el personal activo ni los contratos laborales', async () => {
    const finance = await s.person('sin-personal', ['ADMIN_FINANCIERO']);
    expect((await report(finance, 'staff')).status).toBe(403);
    expect((await report(finance, 'labor-contracts')).status).toBe(403);
  });
});

describe('contratos propios', () => {
  it('un colaborador descarga solo sus contratos: aquí, ninguno', async () => {
    const worker = await s.person('contratos-propios', ['COLABORADOR']);
    const { rows } = await excelOf(report(worker, 'contracts'));
    expect(rows.filter((row) => /^\d+$/u.test(row[0] ?? ''))).toEqual([]);
  });
});

describe('alcance de cada persona', () => {
  it('quien solo ve sus proyectos descarga los suyos y ve solo sus descargas', async () => {
    const director = await s.person('proyectos-direccion', ['DIRECCION']);
    const worker = await s.person('proyectos-propios', ['EQUIPO_PROYECTO']);
    await excelOf(report(director, 'projects'));
    await excelOf(report(worker, 'projects'));
    expect((await history(worker, 'projects')).total).toBe(1);
    expect((await history(director, 'projects')).total).toBeGreaterThanOrEqual(2);
  });

  it('otra empresa no ve los datos ni las descargas de esta', async () => {
    const finance = await s.person('propia', ['ADMIN_FINANCIERO']);
    const { costCenterId } = await ledgerBasics(s);
    const body = await expenseBody(s, finance, costCenterId, day(s, -1));
    await createdId(keyed(s, finance, `${FIN}/expenses`, body));
    await excelOf(report(finance, 'expenses'));
    const stranger = await s.person('ajena', ['ADMIN_FINANCIERO'], { tenantId: s.otherTenant.id });
    expect((await history(stranger, 'expenses')).total).toBe(0);
    const file = await excelOf(report(stranger, 'expenses'));
    expect(file.text).not.toContain('Licencia ficticia');
  });

  it('la aplicación no puede cambiar ni borrar una descarga registrada', async () => {
    const finance = await s.person('historial', ['ADMIN_FINANCIERO']);
    await excelOf(report(finance, 'income'));
    const where = { reportKey: 'income' };
    await expect(
      s.inTenant((tx) => tx.reportDownload.updateMany({ where, data: { rowCount: 0 } })),
    ).rejects.toThrow();
    await expect(s.inTenant((tx) => tx.reportDownload.deleteMany({ where }))).rejects.toThrow();
  });
});
