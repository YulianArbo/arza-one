import { z } from 'zod';

import type { PermissionCode } from '../iam/permissions.js';

// Reportes en Excel con el formato institucional (B52, etapa 6): qué reportes hay, con qué permiso
// se descargan, qué filtros piden y su historial de descargas. El código es el del formato oficial;
// los que no lo tienen dicen «Código por asignar» hasta que Calidad lo defina.

export type ReportFilter = 'none' | 'range' | 'period' | 'year' | 'screen';

export interface ReportDefinition {
  readonly title: string;
  readonly code: string | null;
  readonly process: string;
  readonly permission: PermissionCode;
  /** Ruta que entrega el Excel (POST). */
  readonly path: string;
  /** «screen»: usa los filtros que la persona ya tiene puestos en la pantalla. */
  readonly filter: ReportFilter;
  /** Quien tiene este permiso ve las descargas de todos; los demás, las suyas. Si falta, `permission`. */
  readonly historyPermission?: PermissionCode;
}

const FINANCE = 'Finanzas, contabilidad y tributación';
const PEOPLE = 'Gestión del talento humano';
const QUALITY = 'Sistema de gestión de la calidad';
const SAFETY = 'Seguridad y Salud en el Trabajo (SST)';
const PRIVACY = 'Protección de datos personales';

export const REPORTS = {
  income: {
    title: 'Ingresos: facturas y recaudos',
    code: null,
    process: FINANCE,
    permission: 'finance.invoice.read',
    path: '/v1/reports/income/export',
    filter: 'range',
  },
  expenses: {
    title: 'Gastos',
    code: null,
    process: FINANCE,
    permission: 'finance.ledger.read',
    path: '/v1/reports/expenses/export',
    filter: 'range',
  },
  petty_cash: {
    title: 'Libro de caja menor',
    code: 'RE-FIN-008',
    process: FINANCE,
    permission: 'finance.ledger.read',
    path: '/v1/reports/petty-cash/export',
    filter: 'range',
  },
  costs: {
    title: 'Costos de desarrollo certificados',
    code: null,
    process: FINANCE,
    permission: 'finance.ledger.read',
    path: '/v1/reports/costs/export',
    filter: 'year',
  },
  budget: {
    title: 'Presupuesto anual y seguimiento de ejecución',
    code: 'RE-FIN-005',
    process: FINANCE,
    permission: 'finance.budget.read',
    path: '/v1/reports/budget/export',
    filter: 'year',
  },
  reconciliations: {
    title: 'Libro de conciliaciones bancarias',
    code: 'RE-FIN-007',
    process: FINANCE,
    permission: 'finance.ledger.read',
    path: '/v1/reports/reconciliations/export',
    filter: 'year',
  },
  accounting: {
    title: 'Movimientos contables del mes',
    code: null,
    process: FINANCE,
    permission: 'finance.export',
    path: '/v1/reports/accounting/export',
    filter: 'period',
  },
  staff: {
    title: 'Personal activo',
    code: null,
    process: PEOPLE,
    permission: 'hr.staff_report.export',
    path: '/v1/reports/staff/export',
    filter: 'none',
  },
  labor_contracts: {
    title: 'Contratos laborales y otrosíes',
    code: null,
    process: PEOPLE,
    permission: 'hr.contract.read',
    path: '/v1/reports/labor-contracts/export',
    filter: 'range',
  },
  payroll: {
    title: 'Matriz de reporte de novedades de nómina',
    code: 'RE-GTH-003',
    process: PEOPLE,
    permission: 'hr.payroll_novelty.close',
    path: '/v1/reports/payroll/export',
    filter: 'period',
  },
  // El código y la versión salen de aquí: al crear el formato oficial, se cambian solo en este lugar.
  internal_training: {
    title: 'Informe de capacitación',
    code: null,
    process: PEOPLE,
    permission: 'hr.employee.read',
    historyPermission: 'hr.training.manage',
    path: '/v1/hr/internal-trainings/{id}/report/export',
    filter: 'screen',
  },
  active_breaks: {
    title: 'Registro de asistencia a pausas activas',
    code: 'RE-SST-002',
    process: SAFETY,
    permission: 'sst.break.manage',
    path: '/v1/reports/active-breaks/export',
    filter: 'period',
  },
  contracts: {
    title: 'Contratos con clientes y terceros',
    code: null,
    process: 'Gestión contractual',
    permission: 'contract.read',
    path: '/v1/reports/contracts/export',
    filter: 'range',
  },
  projects: {
    title: 'Proyectos',
    code: null,
    process: 'Desarrollo e ingeniería de software',
    permission: 'project.read_member',
    path: '/v1/reports/projects/export',
    filter: 'range',
  },
  opportunities: {
    title: 'Registro de oportunidades',
    code: 'RE-COM-001',
    process: 'Gestión comercial',
    permission: 'crm.report.read',
    path: '/v1/crm/reports/funnel/export',
    filter: 'screen',
  },
  assets: {
    title: 'Libro auxiliar de activos fijos',
    code: 'RE-ADM-003',
    process: 'Administración',
    permission: 'asset.read',
    path: '/v1/assets/book/export',
    filter: 'none',
  },
  master_list: {
    title: 'Listado maestro de control documental',
    code: 'RE-SGC-001',
    process: QUALITY,
    permission: 'doc.export',
    path: '/v1/master-list/export',
    filter: 'screen',
  },
  quality_actions: {
    title: 'Bitácora de acciones correctivas',
    code: 'RE-SGC-002',
    process: QUALITY,
    permission: 'qms.read',
    path: '/v1/qms/actions/export',
    filter: 'none',
  },
  indicators: {
    title: 'Matriz de indicadores de gestión',
    code: 'RE-SGC-006',
    process: QUALITY,
    permission: 'qms.read',
    path: '/v1/qms/indicators/export',
    filter: 'none',
  },
  legal_requirements: {
    title: 'Matriz de requisitos legales (normograma)',
    code: 'RE-DG-001',
    process: 'Dirección general',
    permission: 'qms.read',
    path: '/v1/qms/legal-requirements/export',
    filter: 'none',
  },
  ip_portfolio: {
    title: 'Portafolio de propiedad intelectual',
    code: 'RE-INN-001',
    process: 'Innovación y propiedad intelectual',
    permission: 'inn.read',
    path: '/v1/innovation/ip-assets/export',
    filter: 'none',
  },
  privacy_requests: {
    title: 'Registro de solicitudes de titulares',
    code: null,
    process: PRIVACY,
    permission: 'privacy.request.manage',
    path: '/v1/privacy-requests/export',
    filter: 'none',
  },
  privacy_incidents: {
    title: 'Registro de incidentes de datos personales',
    code: null,
    process: PRIVACY,
    permission: 'privacy.incident.manage',
    path: '/v1/privacy-incidents/export',
    filter: 'none',
  },
  access_review: {
    title: 'Revisión de accesos',
    code: null,
    process: 'Administración de la plataforma',
    permission: 'iam.access_review.read',
    path: '/v1/access-review/export',
    filter: 'none',
  },
  audit: {
    title: 'Registro de auditoría',
    code: null,
    process: 'Auditoría',
    permission: 'audit.event.export',
    path: '/v1/audit-exports',
    filter: 'screen',
  },
} as const satisfies Record<string, ReportDefinition>;

export type ReportKey = keyof typeof REPORTS;

export const REPORT_KEYS = Object.keys(REPORTS) as [ReportKey, ...ReportKey[]];

/** Filas que caben en un reporte; con más, se pide acotar los filtros. */
export const REPORT_MAX_ROWS = 10_000;

export const REPORT_ERROR_CODES = { tooLarge: 'REPORT_TOO_LARGE' } as const;

const calendarDate = z.iso.date('Escriba una fecha válida');

export const reportRangeSchema = z
  .strictObject({
    from: calendarDate.optional().describe('Desde este día, incluido'),
    to: calendarDate.optional().describe('Hasta este día, incluido'),
  })
  .refine(({ from, to }) => from === undefined || to === undefined || from <= to, {
    path: ['to'],
    message: 'La fecha final debe ser igual o posterior a la inicial.',
  });

export const reportPeriodSchema = z.strictObject({
  period: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/u, 'Elija el mes'),
});

export const reportYearSchema = z.strictObject({
  year: z
    .number('Escriba el año')
    .int('Escriba el año')
    .min(2020, 'Escriba un año desde 2020')
    .max(2100, 'Escriba un año hasta 2100'),
});

export const reportKeyParamsSchema = z.strictObject({ key: z.enum(REPORT_KEYS) });

export const reportDownloadSchema = z.object({
  id: z.uuid(),
  person: z.string(),
  downloaded_at: z.iso.datetime(),
  format: z.enum(['xlsx', 'csv']),
  filters: z.string().describe('Filtros aplicados, en palabras'),
  row_count: z.number().int().nonnegative(),
});

export const reportDownloadsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  by_person: z.array(
    z.object({
      person: z.string(),
      count: z.number().int().positive(),
      last_at: z.iso.datetime(),
    }),
  ),
  data: z.array(reportDownloadSchema).describe('Las 50 más recientes'),
});

export type ReportRange = z.infer<typeof reportRangeSchema>;
export type ReportPeriod = z.infer<typeof reportPeriodSchema>;
export type ReportYear = z.infer<typeof reportYearSchema>;
export type ReportDownload = z.infer<typeof reportDownloadSchema>;
export type ReportDownloadsResponse = z.infer<typeof reportDownloadsResponseSchema>;
