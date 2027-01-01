import {
  CircleQuestionMark,
  Archive,
  BadgeCheck,
  HardHat,
  BookOpen,
  Building,
  Building2,
  Clock,
  Compass,
  Cookie,
  GraduationCap,
  HeartPulse,
  CalendarDays,
  ChartLine,
  ClipboardList,
  Contact,
  Columns3,
  Download,
  FilePlus,
  FileText,
  Filter,
  Gavel,
  Handshake,
  IdCard,
  Inbox,
  KeyRound,
  LayoutTemplate,
  Lightbulb,
  ListChecks,
  FolderKanban,
  Megaphone,
  MessageSquareWarning,
  Network,
  Package,
  PackageCheck,
  Plane,
  Radar,
  Receipt,
  Scale,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Tags,
  Target,
  Trash2,
  TriangleAlert,
  Truck,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  PersonStanding,
  Wallet,
  Workflow,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

import { ADMIN_PATHS } from '../../features/administration/labels';
import { ASSISTANT_PATHS } from '../../features/assistant/labels';
import { AUDIT_PATHS } from '../../features/audit/labels';
import { CONTRACT_PATHS } from '../../features/contracts/labels';
import { CRM_PATHS } from '../../features/crm/labels';
import {
  DISPOSITIONS_PATH,
  MASTER_LIST_PATH,
  REQUESTS_PATH,
  RETENTION_PATH,
} from '../../features/documents/labels';
import { FORMS_PATH, OUTPUT_TEMPLATES_PATH, RECORDS_PATH } from '../../features/forms/labels';
import { NTF_PATHS } from '../../features/notifications/labels';
import { PRIVACY_PATHS } from '../../features/privacy/labels';
import { B42_PATHS } from '../../features/privacy/request-labels';
import { PROJECT_PATHS } from '../../features/projects/labels';
import { WEBSITE_PATHS } from '../../features/website/labels';
import { SERVICE_PATHS } from '../../features/service/labels';
import { WF_PATHS } from '../../features/workflows/labels';

/** Submódulo del menú lateral (B22B): una pantalla del módulo y quién puede abrirla. */
export interface Submodule {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  /** Basta con uno. Los mismos permisos que exige la pantalla; la API sigue siendo la barrera. */
  readonly anyOf: readonly string[];
  /** Pide el permiso sobre toda la empresa: quien solo ve lo propio no lo ve. */
  readonly wholeCompany?: boolean;
  /** Parte de otro submódulo: el menú la muestra solo dentro de esa dirección (SST, B37). */
  readonly within?: string;
}

function sub(href: string, label: string, icon: LucideIcon, ...anyOf: string[]): Submodule {
  return { href, label, icon, anyOf };
}

/** Submódulo que pide el permiso sobre toda la empresa, no solo sobre lo propio. */
function companySub(href: string, label: string, icon: LucideIcon, code: string): Submodule {
  return { href, label, icon, anyOf: [code], wholeCompany: true };
}

const COMMERCIAL = [
  sub(CRM_PATHS.funnel, 'Embudo', Filter, 'crm.opportunity.read'),
  sub(CRM_PATHS.leads, 'Prospectos', UserPlus, 'crm.lead.read'),
  sub(CRM_PATHS.quotes, 'Cotizaciones', FileText, 'crm.quote.read'),
  sub(CRM_PATHS.services, 'Portafolio', Tags, 'crm.quote.read'),
  sub(CRM_PATHS.activities, 'Actividades', CalendarDays, 'crm.lead.read'),
  sub(CRM_PATHS.campaigns, 'Campañas', Megaphone, 'crm.lead.read'),
  sub(CRM_PATHS.report, 'Informe', ChartLine, 'crm.report.read'),
];

const SERVICE = [
  sub(SERVICE_PATHS.inbox, 'Tiquetes', Inbox, 'service.ticket.read'),
  sub(SERVICE_PATHS.pqrsfInbox, 'PQRSF', MessageSquareWarning, 'service.pqrsf.read'),
  companySub(SERVICE_PATHS.warranties, 'Garantías', ShieldCheck, 'service.ticket.read'),
  companySub(SERVICE_PATHS.policies, 'Acuerdos', Handshake, 'service.ticket.read'),
  companySub(SERVICE_PATHS.surveys, 'Encuestas y NPS', Smile, 'service.ticket.read'),
  sub(SERVICE_PATHS.knowledge, 'Base de conocimiento', BookOpen, 'service.kb.read'),
];

const PURCHASES = [
  sub(
    '/app/compras/solicitudes',
    'Solicitudes',
    FilePlus,
    'purchase.read',
    'purchase.request.create',
  ),
  sub('/app/compras/cuadro-comparativo', 'Cuadro comparativo', Columns3, 'purchase.read'),
  sub('/app/compras/ordenes', 'Órdenes', ClipboardList, 'purchase.read'),
  sub('/app/compras/recepciones', 'Recepciones', PackageCheck, 'purchase.read'),
  sub('/app/compras/proveedores', 'Proveedores', Truck, 'purchase.read'),
  sub('/app/compras/viajes', 'Viajes', Plane, 'purchase.read', 'purchase.travel.request'),
  sub('/app/compras/activos', 'Activos', Package, 'asset.read'),
  sub('/app/compras/activos/mantenimientos', 'Mantenimientos', Wrench, 'asset.read'),
];

const DOCUMENTS = [
  sub(MASTER_LIST_PATH, 'Listado maestro', ListChecks, 'doc.document.read'),
  sub(RECORDS_PATH, 'Registros', ClipboardList, 'doc.document.read'),
  sub(FORMS_PATH, 'Formatos', LayoutTemplate, 'doc.document.read'),
  sub(REQUESTS_PATH, 'Solicitudes', FilePlus, 'doc.document.read'),
  sub(RETENTION_PATH, 'Retención', Archive, 'doc.retention.manage'),
  sub(DISPOSITIONS_PATH, 'Disposición', Trash2, 'doc.disposition.approve'),
];

const FINANCE = [
  sub('/app/finanzas/facturas', 'Facturas y recaudos', Receipt, 'finance.invoice.read'),
  sub('/app/finanzas/presupuesto', 'Presupuesto', ChartLine, 'finance.budget.read'),
  sub('/app/finanzas/gastos', 'Gastos', Wallet, 'finance.ledger.read', 'finance.expense.manage'),
  sub('/app/finanzas/caja-menor', 'Caja menor', Wallet, 'finance.ledger.read'),
  sub('/app/finanzas/conciliaciones', 'Conciliación bancaria', Scale, 'finance.ledger.read'),
  sub(
    '/app/finanzas/certificaciones',
    'Certificación de costos',
    ListChecks,
    'finance.ledger.read',
  ),
  sub('/app/finanzas/cierre', 'Cierre y exportación', Download, 'finance.ledger.read'),
  sub(
    '/app/finanzas/parametros-tributarios',
    'Parámetros tributarios y laborales',
    SlidersHorizontal,
    'finance.tax_parameter.manage',
  ),
];

const PRIVACY = [
  sub(B42_PATHS.requests, 'Solicitudes de titulares', Inbox, 'privacy.request.manage'),
  sub(B42_PATHS.incidents, 'Incidentes', ShieldAlert, 'privacy.incident.manage'),
  sub(PRIVACY_PATHS.activities, 'Actividades de tratamiento', Workflow, 'privacy.activity.manage'),
  sub(PRIVACY_PATHS.notices, 'Avisos y versiones', FileText, 'privacy.notice.manage'),
  sub(PRIVACY_PATHS.consents, 'Autorizaciones', ShieldCheck, 'privacy.consent.read'),
  sub(PRIVACY_PATHS.processors, 'Encargados', Handshake, 'privacy.processor.manage'),
  sub(B42_PATHS.cookies, 'Cookies', Cookie, 'privacy.notice.manage'),
];

const WEBSITE = [
  sub(WEBSITE_PATHS.pages, 'Páginas', FileText, 'web.page.manage'),
  sub(WEBSITE_PATHS.profile, 'Datos de la empresa', Contact, 'web.page.manage'),
  sub(WEBSITE_PATHS.projects, 'Proyectos', FolderKanban, 'web.entry.read'),
  sub(WEBSITE_PATHS.news, 'Noticias', Megaphone, 'web.entry.read'),
  sub(WEBSITE_PATHS.faq, 'Preguntas frecuentes', CircleQuestionMark, 'web.entry.read'),
  sub(
    WEBSITE_PATHS.texts,
    'Textos legales',
    Scale,
    'web.legal_text.manage',
    'web.legal_text.publish',
  ),
  sub(WEBSITE_PATHS.submissions, 'Formularios recibidos', Inbox, 'web.submission.read'),
];

const ADMINISTRATION = [
  sub(ADMIN_PATHS.users, 'Usuarios', Users, 'iam.user.read'),
  sub(ADMIN_PATHS.roles, 'Roles y permisos', KeyRound, 'iam.role.read'),
  sub(ADMIN_PATHS.delegations, 'Delegaciones', UserCog, 'iam.delegation.manage'),
  sub(ADMIN_PATHS.accessReview, 'Revisión de accesos', UserCheck, 'iam.access_review.read'),
  sub(WF_PATHS.definitions, 'Flujos', Workflow, 'wf.definition.manage'),
  sub(NTF_PATHS.templates, 'Plantillas de aviso', LayoutTemplate, 'ntf.template.manage'),
  sub(OUTPUT_TEMPLATES_PATH, 'Plantillas de salida', LayoutTemplate, 'doc.form_template.manage'),
  sub(ADMIN_PATHS.company, 'Empresa y sedes', Building, 'core.tenant.read'),
  sub(ADMIN_PATHS.structure, 'Procesos y cargos', Network, 'core.org.read'),
  sub(ADMIN_PATHS.costCenters, 'Centros de costo', Wallet, 'core.org.read'),
  sub(ADMIN_PATHS.catalogs, 'Catálogos', Tags, 'core.parameter.read'),
  sub(ADMIN_PATHS.parameters, 'Parámetros', SlidersHorizontal, 'core.parameter.read'),
  sub(ADMIN_PATHS.sequences, 'Consecutivos', ListChecks, 'core.sequence.manage'),
  sub(ADMIN_PATHS.holidays, 'Festivos', CalendarDays, 'core.parameter.read'),
  sub(ADMIN_PATHS.announcements, 'Comunicados', Megaphone, 'core.announcement.manage'),
  // Multiempresa (B48): solo el operador, en la empresa que opera la plataforma.
  sub(ADMIN_PATHS.tenants, 'Empresas de la plataforma', Building2, 'platform.tenant.read'),
];

const AUDIT = [
  sub(AUDIT_PATHS.events, 'Consulta de eventos', ListChecks, 'audit.event.read'),
  sub(AUDIT_PATHS.security, 'Eventos de seguridad', ShieldAlert, 'audit.security.read'),
  sub(AUDIT_PATHS.exports, 'Exportaciones', Download, 'audit.event.read'),
  sub(AUDIT_PATHS.integrity, 'Verificación de integridad', ShieldCheck, 'audit.chain.verify'),
];

// Módulos cuya portada es su propio listado: el menú suma sus otras pantallas.
const TASKS = [companySub(WF_PATHS.board, 'Tablero de tareas', Columns3, 'wf.task.read_all')];
const CONTRACTS = [
  sub(CONTRACT_PATHS.labor, 'Contratos laborales', IdCard, 'hr.contract.read'),
  sub(CONTRACT_PATHS.clauses, 'Biblioteca de cláusulas', BookOpen, 'contract.read'),
];
const PROJECTS = [sub(PROJECT_PATHS.myHours, 'Mis horas', Clock, 'project.time.log')];

const QUALITY_PATH = '/app/calidad';
const QUALITY = [
  companySub(`${QUALITY_PATH}/no-conformidades`, 'No conformidades', TriangleAlert, 'qms.read'),
  companySub(`${QUALITY_PATH}/acciones`, 'Bitácora de acciones', ListChecks, 'qms.read'),
  companySub(`${QUALITY_PATH}/riesgos`, 'Riesgos y oportunidades', ShieldAlert, 'qms.read'),
  companySub(`${QUALITY_PATH}/procesos`, 'Mapa de procesos', Network, 'qms.read'),
  companySub(`${QUALITY_PATH}/contexto`, 'Contexto y partes interesadas', Compass, 'qms.read'),
  companySub(`${QUALITY_PATH}/lecciones`, 'Lecciones aprendidas', GraduationCap, 'qms.lesson.read'),
  companySub(`${QUALITY_PATH}/auditorias`, 'Programa y auditorías', ClipboardList, 'qms.read'),
  companySub(`${QUALITY_PATH}/indicadores`, 'Indicadores', ChartLine, 'qms.read'),
  companySub(`${QUALITY_PATH}/revision-direccion`, 'Revisión por la dirección', Gavel, 'qms.read'),
];

const INNOVATION_PATH = '/app/innovacion';
const INNOVATION = [
  companySub(`${INNOVATION_PATH}/ideas`, 'Banco de ideas', Lightbulb, 'inn.read'),
  companySub(`${INNOVATION_PATH}/hoja-de-ruta`, 'Hoja de ruta', Target, 'inn.read'),
  companySub(
    `${INNOVATION_PATH}/propiedad-intelectual`,
    'Propiedad intelectual',
    BadgeCheck,
    'inn.read',
  ),
  companySub(`${INNOVATION_PATH}/vigilancia`, 'Vigilancia y competencia', Radar, 'inn.read'),
];

// Partes del SG-SST (B37): se despliegan al entrar a «Seguridad y salud».
const SST_PATH = '/app/talento-y-sst/sst';
const SST = [
  sub(`${SST_PATH}/incidentes`, 'Incidentes y reportes', TriangleAlert, 'sst.read'),
  sub(`${SST_PATH}/peligros`, 'Matriz de peligros', ShieldAlert, 'sst.read'),
  sub(`${SST_PATH}/plan`, 'Plan anual de trabajo', CalendarDays, 'sst.read'),
  sub(`${SST_PATH}/inspecciones`, 'Inspecciones', ClipboardList, 'sst.read'),
  sub(`${SST_PATH}/salud`, 'Salud y protección', HeartPulse, 'sst.read'),
  sub(`${SST_PATH}/pausas-activas`, 'Pausas activas', PersonStanding, 'sst.break.manage'),
  sub(`${SST_PATH}/comites`, 'Comités', Users, 'sst.committee.read', 'sst.incident.report'),
  sub(`${SST_PATH}/estandares`, 'Estándares mínimos', ListChecks, 'sst.read'),
].map((entry): Submodule => ({ ...entry, within: SST_PATH }));

// Talento humano (B36): las páginas de la segunda parte del módulo, cada una con su permiso.
const TALENT = [
  companySub(
    '/app/talento-y-sst/colaboradores',
    'Ficha del colaborador',
    IdCard,
    'hr.employee.read',
  ),
  sub(
    '/app/talento-y-sst/ausencias',
    'Permisos y vacaciones',
    CalendarDays,
    'hr.leave.approve',
    'hr.overtime.authorize',
  ),
  sub('/app/talento-y-sst/nomina', 'Novedades de nómina', Wallet, 'hr.payroll_novelty.close'),
  sub(
    '/app/talento-y-sst/desempeno',
    'Desempeño y formación',
    ChartLine,
    'hr.performance.manage',
    'hr.training.manage',
  ),
  sub('/app/talento-y-sst/disciplinarios', 'Disciplinarios', Scale, 'hr.disciplinary.manage'),
  sub('/app/talento-y-sst/impugnaciones', 'Impugnaciones', Gavel, 'hr.disciplinary.review'),
  sub('/app/talento-y-sst/retiros', 'Retiros', UserCheck, 'hr.offboarding.manage'),
  sub(SST_PATH, 'Seguridad y salud', HardHat, 'sst.read'),
  ...SST,
];

// Asistente de IA (B47): preguntar, y el gobierno del asistente según el rol.
const ASSISTANT = [
  sub(ASSISTANT_PATHS.home, 'Preguntar', Sparkles, 'ai.assist.use'),
  sub(ASSISTANT_PATHS.usage, 'Registro de usos', ListChecks, 'ai.request.read'),
  sub(ASSISTANT_PATHS.useCases, 'Usos activos', SlidersHorizontal, 'ai.use_case.manage'),
  sub(ASSISTANT_PATHS.prompts, 'Instrucciones', FileText, 'ai.prompt.manage'),
];

/** Submódulos por módulo (slug del menú). Los módulos que no figuran se abren desde su portada. */
export const SUBMODULES: Readonly<Record<string, readonly Submodule[]>> = {
  'mis-tareas': TASKS,
  comercial: COMMERCIAL,
  contratos: CONTRACTS,
  proyectos: PROJECTS,
  servicio: SERVICE,
  compras: PURCHASES,
  documentos: DOCUMENTS,
  finanzas: FINANCE,
  calidad: QUALITY,
  innovacion: INNOVATION,
  'talento-y-sst': TALENT,
  privacidad: PRIVACY,
  'sitio-web': WEBSITE,
  administracion: ADMINISTRATION,
  auditoria: AUDIT,
  asistente: ASSISTANT,
};
