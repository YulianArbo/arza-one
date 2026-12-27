import { REPORT_MAX_ROWS } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { ReportTable } from '../../core/index.js';
import { projectRefs } from '../../project/index.js';
import { Money } from '../domain/ledger-rules.js';
import { budgetExecution } from './budget-execution.js';
import { reconciliationView } from './reconciliations.js';

// Filas de los reportes de Finanzas que se piden por año: costos certificados, presupuesto con su
// ejecución y conciliaciones bancarias.

const TAKE = REPORT_MAX_ROWS + 1;

const PHASE_TEXT: Readonly<Record<string, string>> = {
  research: 'Investigación',
  development: 'Desarrollo tecnológico',
  innovation: 'Innovación',
};

function sumOf(values: readonly string[]): string {
  return values.reduce((sum, value) => sum.plus(value), new Money(0)).toFixed(2);
}

function monthsOf(year: number) {
  return { period: { startsWith: `${String(year)}-` }, deletedAt: null };
}

export async function costsTable(tx: TenantTransaction, year: number): Promise<ReportTable> {
  const certified = await tx.finCostCertification.findMany({
    where: monthsOf(year),
    orderBy: [{ period: 'asc' }, { code: 'asc' }],
    take: TAKE,
  });
  const projects = await projectRefs(
    tx,
    certified.map(({ projectId }) => projectId),
  );
  return {
    columns: [
      { header: 'Mes' },
      { header: 'Certificación' },
      { header: 'Código del proyecto' },
      { header: 'Proyecto' },
      { header: 'Fase' },
      { header: 'Horas aprobadas', kind: 'number' },
      { header: 'Costo', kind: 'money' },
    ],
    rows: certified.map((row) => {
      const project = projects.get(row.projectId);
      return [
        row.period,
        row.code,
        project?.code ?? null,
        project?.name ?? 'Proyecto',
        PHASE_TEXT[row.phase] ?? row.phase,
        row.hours.toFixed(2),
        row.amount.toFixed(2),
      ];
    }),
    totals: [
      ...[null, null, null, null, null],
      sumOf(certified.map(({ hours }) => hours.toFixed(2))),
      sumOf(certified.map(({ amount }) => amount.toFixed(2))),
    ],
  };
}

/** Lo planeado contra lo ejecutado; un presupuesto en borrador no cuenta como planeado. */
export async function budgetTable(tx: TenantTransaction, year: number): Promise<ReportTable> {
  const lines = await tx.finBudgetLine.findMany({
    where: { deletedAt: null, budget: { year, status: 'approved', deletedAt: null } },
  });
  const { rows } = await budgetExecution(tx, year, lines);
  const planned = sumOf(rows.map((row) => row.planned));
  const executed = sumOf(rows.map((row) => row.executed));
  return {
    columns: [
      { header: 'Código' },
      { header: 'Centro de costo' },
      { header: 'Rubro' },
      { header: 'Presupuestado', kind: 'money' },
      { header: 'Ejecutado', kind: 'money' },
      { header: 'Disponible', kind: 'money' },
      { header: '% ejecutado', kind: 'percent' },
    ],
    rows: rows.map((row) => [
      row.cost_center.code,
      row.cost_center.name,
      row.category.label,
      row.planned,
      row.executed,
      new Money(row.planned).minus(row.executed).toFixed(2),
      executedShare(row.planned, row.executed),
    ]),
    totals: [
      ...[null, null, null],
      planned,
      executed,
      new Money(planned).minus(executed).toFixed(2),
      executedShare(planned, executed),
    ],
  };
}

/** Porcentaje ejecutado; vacío si no había nada presupuestado. */
function executedShare(planned: string, executed: string): string | null {
  const base = new Money(planned);
  return base.isZero() ? null : new Money(executed).dividedBy(base).times(100).toFixed(2);
}

export async function reconciliationsTable(
  tx: TenantTransaction,
  year: number,
): Promise<ReportTable> {
  const found = await tx.finBankReconciliation.findMany({
    where: monthsOf(year),
    orderBy: [{ period: 'asc' }, { account: 'asc' }],
    take: TAKE,
  });
  return {
    columns: [
      { header: 'Mes' },
      { header: 'Cuenta' },
      { header: 'Saldo en libros', kind: 'money' },
      { header: 'Saldo en banco', kind: 'money' },
      { header: 'Partidas conciliatorias' },
      { header: 'Diferencia sin explicar', kind: 'money' },
      { header: 'Estado' },
    ],
    rows: found.map((row) => {
      const view = reconciliationView(row);
      return [
        view.period,
        view.account,
        view.book_balance,
        view.bank_balance,
        view.differences.map((item) => `${item.description}: ${item.amount}`).join('\n') || null,
        view.unexplained,
        view.status === 'reconciled' ? 'Conciliada' : 'Borrador',
      ];
    }),
  };
}
