import { REPORT_MAX_ROWS, type ExportRowType, type ReportRange } from '@arza/contracts';

import type { Prisma } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  catalogLabels,
  costCenterRefs,
  dateFilter,
  toCalendarDate,
  type ReportCell,
  type ReportTable,
} from '../../core/index.js';
import { financeParties } from '../../party/index.js';
import { Money } from '../domain/ledger-rules.js';
import { accountingRows } from './accounting-rows.js';
import { CATEGORY_CATALOG } from './ledger-support.js';

// Filas de los reportes de movimientos: ingresos, gastos, caja menor y los del mes contable. Se pide
// una fila más que el tope para que el reporte avise que hay que acotar los filtros.

const TAKE = REPORT_MAX_ROWS + 1;

const INVOICE_TEXT: Readonly<Record<string, string>> = {
  issued: 'Emitida',
  partially_paid: 'Pago parcial',
  paid: 'Pagada',
};
const EXPENSE_TEXT: Readonly<Record<string, string>> = {
  pending: 'Por decidir',
  approved: 'Aprobado',
  rejected: 'Rechazado',
};
const PETTY_CASH_TEXT: Readonly<Record<string, string>> = {
  opening: 'Apertura',
  voucher: 'Vale',
  replenishment: 'Reembolso',
};
const MOVEMENT_TEXT: Readonly<Record<ExportRowType, string>> = {
  invoice: 'Factura',
  credit_note: 'Nota crédito',
  payment: 'Recaudo',
  expense: 'Gasto',
  petty_cash: 'Caja menor',
};

function money(value: Prisma.Decimal | null): string {
  return value?.toFixed(2) ?? '0.00';
}

function sumOf(values: readonly string[]): string {
  return values.reduce((sum, value) => sum.plus(value), new Money(0)).toFixed(2);
}

function amounts(rows: readonly { amount: Prisma.Decimal }[]): string {
  return sumOf(rows.map(({ amount }) => money(amount)));
}

function columnSum(rows: readonly (readonly ReportCell[])[], index: number): string {
  return sumOf(rows.map((row) => row[index] ?? '0'));
}

const INCOME_COLUMNS: ReportTable['columns'] = [
  { header: 'Fecha de emisión', kind: 'date' },
  { header: 'Factura' },
  { header: 'NIT o documento' },
  { header: 'Cliente' },
  { header: 'Estado' },
  { header: 'Vence', kind: 'date' },
  { header: 'Subtotal', kind: 'money' },
  { header: 'Impuestos', kind: 'money' },
  { header: 'Retenciones', kind: 'money' },
  { header: 'Total', kind: 'money' },
  { header: 'Notas crédito', kind: 'money' },
  { header: 'Recaudado', kind: 'money' },
  { header: 'Saldo', kind: 'money' },
];

type IncomeInvoice = Prisma.FinInvoiceGetPayload<{
  include: {
    payments: { select: { amount: true } };
    creditNotes: { select: { amount: true } };
  };
}>;

function incomeRow(
  invoice: IncomeInvoice,
  party: { readonly name: string; readonly taxId: string | null } | undefined,
): ReportCell[] {
  const paid = amounts(invoice.payments);
  const credited = amounts(invoice.creditNotes);
  const balance = new Money(money(invoice.total)).minus(paid).minus(credited);
  return [
    invoice.issueDate === null ? null : toCalendarDate(invoice.issueDate),
    invoice.fiscalNumber ?? invoice.code,
    party?.taxId ?? null,
    party?.name ?? 'Cliente',
    INVOICE_TEXT[invoice.status] ?? invoice.status,
    invoice.dueDate === null ? null : toCalendarDate(invoice.dueDate),
    money(invoice.subtotal),
    money(invoice.taxTotal),
    money(invoice.withholdingTotal),
    money(invoice.total),
    credited,
    paid,
    Money.max(balance, 0).toFixed(2),
  ];
}

/** Facturas emitidas en el rango, sin las anuladas, con lo recaudado hasta hoy y su saldo. */
export async function incomeTable(tx: TenantTransaction, range: ReportRange): Promise<ReportTable> {
  const invoices = await tx.finInvoice.findMany({
    where: {
      deletedAt: null,
      status: { in: Object.keys(INVOICE_TEXT) },
      issueDate: { not: null, ...dateFilter(range) },
    },
    include: {
      payments: { where: { deletedAt: null }, select: { amount: true } },
      creditNotes: { where: { deletedAt: null }, select: { amount: true } },
    },
    orderBy: [{ issueDate: 'asc' }, { code: 'asc' }],
    take: TAKE,
  });
  const parties = await financeParties(
    tx,
    invoices.map(({ partyId }) => partyId),
  );
  const rows = invoices.map((invoice) => incomeRow(invoice, parties.get(invoice.partyId)));
  return {
    columns: INCOME_COLUMNS,
    rows,
    totals: [
      ...[null, null, null, null, null, null],
      ...[6, 7, 8, 9, 10, 11, 12].map((index) => columnSum(rows, index)),
    ],
  };
}

type Lookup = ReadonlyMap<string, { readonly code: string; readonly name: string }>;

function centerText(centers: Lookup, id: string | null): string | null {
  const center = id === null ? undefined : centers.get(id);
  return center === undefined ? null : `${center.code} ${center.name}`;
}

/** Centros de costo y rubros de los registros, para mostrarlos con su nombre. */
async function ledgerNames(
  tx: TenantTransaction,
  rows: readonly { costCenterId: string | null }[],
) {
  const [centers, categories] = await Promise.all([
    costCenterRefs(
      tx,
      rows.flatMap(({ costCenterId }) => costCenterId ?? []),
    ),
    catalogLabels(tx, CATEGORY_CATALOG),
  ]);
  return { centers, categories };
}

const EXPENSE_COLUMNS: ReportTable['columns'] = [
  { header: 'Fecha', kind: 'date' },
  { header: 'Código' },
  { header: 'Proveedor' },
  { header: 'NIT o documento' },
  { header: 'Descripción' },
  { header: 'Centro de costo' },
  { header: 'Rubro' },
  { header: 'Estado' },
  { header: 'Valor', kind: 'money' },
];

/** Todos los gastos del rango con su estado; el total suma solo los aprobados. */
export async function expensesTable(
  tx: TenantTransaction,
  range: ReportRange,
): Promise<ReportTable> {
  const expenses = await tx.finExpense.findMany({
    where: { deletedAt: null, expenseDate: dateFilter(range) },
    orderBy: [{ expenseDate: 'asc' }, { code: 'asc' }],
    take: TAKE,
  });
  const { centers, categories } = await ledgerNames(tx, expenses);
  const suppliers = await financeParties(
    tx,
    expenses.flatMap(({ supplierId }) => supplierId ?? []),
  );
  return {
    columns: EXPENSE_COLUMNS,
    rows: expenses.map((expense) => {
      const supplier = suppliers.get(expense.supplierId ?? '');
      return [
        toCalendarDate(expense.expenseDate),
        expense.code,
        supplier?.name ?? null,
        supplier?.taxId ?? null,
        expense.description,
        centerText(centers, expense.costCenterId),
        categories.get(expense.category) ?? expense.category,
        EXPENSE_TEXT[expense.status] ?? expense.status,
        money(expense.amount),
      ];
    }),
    totals: [
      ...['Solo los aprobados', null, null, null, null, null, null, null],
      amounts(expenses.filter(({ status }) => status === 'approved')),
    ],
  };
}

const PETTY_CASH_COLUMNS: ReportTable['columns'] = [
  { header: 'Fecha', kind: 'date' },
  { header: 'Comprobante' },
  { header: 'Tipo' },
  { header: 'Concepto' },
  { header: 'Centro de costo' },
  { header: 'Rubro' },
  { header: 'Entrada', kind: 'money' },
  { header: 'Salida', kind: 'money' },
  { header: 'Saldo', kind: 'money' },
];

/** Libro de caja menor (RE-FIN-008): entradas, salidas y el saldo de cada movimiento. */
export async function pettyCashTable(
  tx: TenantTransaction,
  range: ReportRange,
): Promise<ReportTable> {
  const movements = await tx.finPettyCash.findMany({
    where: { deletedAt: null, movementDate: dateFilter(range) },
    orderBy: [{ movementDate: 'asc' }, { createdAt: 'asc' }],
    take: TAKE,
  });
  const { centers, categories } = await ledgerNames(tx, movements);
  return {
    columns: PETTY_CASH_COLUMNS,
    rows: movements.map((row) => [
      toCalendarDate(row.movementDate),
      row.code,
      PETTY_CASH_TEXT[row.type] ?? row.type,
      row.concept,
      centerText(centers, row.costCenterId),
      row.category === null ? null : (categories.get(row.category) ?? row.category),
      row.type === 'voucher' ? null : money(row.amount),
      row.type === 'voucher' ? money(row.amount) : null,
      money(row.balance),
    ]),
    totals: [
      ...[null, null, null, null, null, null],
      amounts(movements.filter(({ type }) => type !== 'voucher')),
      amounts(movements.filter(({ type }) => type === 'voucher')),
      movements.at(-1)?.balance.toFixed(2) ?? null,
    ],
  };
}

/** Los mismos movimientos del archivo contable del mes, para leerlos y firmarlos. */
export async function accountingTable(tx: TenantTransaction, period: string): Promise<ReportTable> {
  const rows = await accountingRows(tx, period);
  return {
    columns: [
      { header: 'Fecha', kind: 'date' },
      { header: 'Tipo' },
      { header: 'Número' },
      { header: 'NIT o documento' },
      { header: 'Tercero' },
      { header: 'Centro de costo' },
      { header: 'Rubro' },
      { header: 'Valor', kind: 'money' },
      { header: 'Referencia' },
    ],
    rows: rows.map((row) => [
      row.date,
      MOVEMENT_TEXT[row.type],
      row.number,
      row.taxId,
      row.party,
      row.costCenter,
      row.category,
      row.amount,
      row.reference,
    ]),
  };
}
