import type { JobsOptions } from 'bullmq';
import { z } from 'zod';

// Colas y trabajos en segundo plano (ADR-014, numeral 13.2). La API (o un comando) los encola y
// el worker los procesa; ambos usan estas mismas definiciones.

/** Colas de la plataforma. Cada módulo de negocio agregará las suyas. */
export const QUEUES = { platform: 'platform' } as const;

/**
 * Todo trabajo lleva la empresa en cuyo nombre se ejecuta, que el worker fija en la transacción
 * igual que la API (numeral 13.2), y el identificador de correlación para seguirlo en los registros.
 */
const tenantJobSchema = z.object({
  tenantId: z.uuid(),
  /** null en trabajos del sistema, sin usuario. */
  userId: z.uuid().nullable(),
  correlationId: z.uuid(),
});

/** Trabajo de ejemplo (B06): envía un correo de prueba con el nombre de la empresa. */
const exampleEmailJobSchema = tenantJobSchema.extend({
  recipient: z.email(),
});

/**
 * Correo de una cuenta: invitación, recuperación de contraseña o aviso de cambio (B08) y avisos de
 * seguridad del segundo factor y de un equipo nuevo (B09) y cambios de roles (B10). Solo lleva el usuario, el propósito y
 * el momento: el worker crea el enlace al enviarlo, así la llave nunca queda guardada en la cola, y
 * lee lo demás de la base de datos.
 */
const accountEmailJobSchema = tenantJobSchema.extend({
  accountUserId: z.uuid(),
  purpose: z.enum([
    'invitation',
    'password_reset',
    'password_changed',
    'mfa_enabled',
    'mfa_changed',
    'mfa_disabled',
    'mfa_reset',
    'recovery_codes_regenerated',
    'recovery_code_used',
    'new_device',
    'permissions_changed',
  ]),
  /** Momento del hecho que se avisa; los correos con enlace no lo necesitan. */
  occurredAt: z.iso.datetime({ offset: true }).optional(),
});

/**
 * Verificación diaria de la cadena de la auditoría (B11, ficha 17.20). Es del sistema y no lleva
 * empresa: el worker abre el contexto de cada una para verificarla.
 */
const auditChainCheckJobSchema = z.object({});

/**
 * Análisis de un archivo recién subido (B14, numeral 13.2): antivirus, tipo real y huella SHA-256.
 * Solo lleva el archivo; el worker lee lo demás de la base de datos y del almacenamiento.
 */
const fileScanJobSchema = tenantJobSchema.extend({ fileId: z.uuid() });

/**
 * Conversión a PDF del archivo fuente de una versión (B18, ficha 17.4) con Gotenberg. Solo lleva
 * la versión; el worker lee lo demás de la base de datos y del almacenamiento.
 */
const versionRenderJobSchema = tenantJobSchema.extend({ versionId: z.uuid() });

/**
 * Escalamiento de las tareas vencidas (B15, ficha 17.5). Es del sistema y no lleva empresa: el
 * worker revisa cada empresa que tiene tareas vencidas.
 */
const wfOverdueCheckJobSchema = z.object({});

/**
 * Avisos (B16): publica la bandeja de salida y envía los correos cuya hora llegó. Es del sistema y
 * no lleva empresa: el worker revisa cada empresa con eventos o correos pendientes.
 */
const ntfDispatchJobSchema = z.object({});

/**
 * PDF de los formatos digitales (B20): genera el PDF de los registros diligenciados que terminaron
 * y la copia de consulta de las versiones vigentes. Es del sistema y no lleva empresa: el worker
 * revisa cada empresa con PDF pendientes.
 */
const docPdfRenderJobSchema = z.object({});

/**
 * Disposición final (B21, numeral 12.4). La propuesta del mes de cada empresa con documentos de
 * retención vencida (si aún no existe), y la ejecución de las propuestas aprobadas con su acta. Son
 * del sistema y no llevan empresa. Ninguno elimina nada sin una propuesta aprobada.
 */
const docDispositionProposeJobSchema = z.object({});
const docDispositionExecuteJobSchema = z.object({});

/**
 * Texto de las versiones vigentes para la búsqueda (B21, numeral 13.2). Es del sistema y no lleva
 * empresa: el worker revisa cada empresa con versiones sin su texto.
 */
const docTextExtractJobSchema = z.object({});

/**
 * Recordatorios de las actividades comerciales (B22): es del sistema y no lleva empresa; el worker
 * revisa cada empresa con actividades por empezar.
 */
const crmActivityRemindJobSchema = z.object({});

/**
 * Cotizaciones (B23): el PDF FT-COM-001 de las aprobadas y el correo con el enlace de las enviadas,
 * y cada día el vencimiento de las enviadas cuya vigencia pasó. Son del sistema y no llevan empresa.
 */
const crmQuoteWorkJobSchema = z.object({});
const crmQuoteExpireJobSchema = z.object({});

/**
 * Contratos (B24): el PDF definitivo de los contratos y otrosíes aprobados, y cada día las alertas
 * de vencimiento y las obligaciones. Son del sistema y no llevan empresa.
 */
const ctrPdfRenderJobSchema = z.object({});
const ctrFollowUpJobSchema = z.object({});

/**
 * Firma electrónica (B25): cada pocos segundos, los correos con enlace, los códigos pedidos y el
 * documento firmado de los procesos que terminaron; cada día, los recordatorios y los vencimientos.
 * Son del sistema y no llevan empresa. El código nunca va en la cola: el worker lo genera.
 */
const sigWorkJobSchema = z.object({});
const sigFollowUpJobSchema = z.object({});

/**
 * Actas de entrega de los proyectos (B27): cada pocos segundos, la que ya tiene su PDF sale a firma
 * del cliente y la que el cliente respondió deja aceptado o devuelto su entregable. Del sistema.
 */
const prjAcceptanceWorkJobSchema = z.object({});
/**
 * Comodatos de los activos (B34): cada pocos segundos, el que ya tiene su PDF sale a firma del
 * colaborador y el que se firmó o se cerró deja vigente o anulada su asignación. Del sistema.
 */
const astLoanWorkJobSchema = z.object({});
const hrRetentionJobSchema = z.object({});
const hrDailyWorkJobSchema = z.object({});
/**
 * Prórrogas y otrosíes del contrato laboral (B51, E4.2): cada minuto, la firmada queda firmada y
 * se aplica cuando llega su fecha; la rechazada, vencida o anulada se cierra. Del sistema.
 */
const hrAmendmentWorkJobSchema = z.object({});
/** Certificados laborales de los retirados, por correo personal (B51, decisión 34). Del sistema. */
const hrCertificateMailJobSchema = z.object({});
/** Citaciones y decisiones del proceso disciplinario en PDF (B51, decisión 56). Del sistema. */
const hrDisciplinaryPdfJobSchema = z.object({});
/** Intentos sin tiempo e informes de capacitaciones internas (B53). Del sistema. */
const hrTrainingWorkJobSchema = z.object({});
const sstDailyWorkJobSchema = z.object({});
/** Recordatorio de la pausa activa a su hora sugerida (B53). Del sistema. */
const sstBreakRemindersJobSchema = z.object({});
const qmsDailyWorkJobSchema = z.object({});
/** Recordatorio de los parámetros tributarios y laborales (B52, etapa 5). Del sistema. */
const finParameterReminderJobSchema = z.object({});
/** Alertas de renovación de marcas y dominios de Innovación (B40, decisión 6). Del sistema. */
const innDailyWorkJobSchema = z.object({});
/** Índice del asistente de IA (B47, decisión 3): fragmentos del texto vigente. Del sistema. */
const aiIndexWorkJobSchema = z.object({});
/** Exportaciones completas de las empresas (B48): generar las pedidas y vencer las viejas. */
const tenantExportWorkJobSchema = z.object({});
/** Eliminación de las empresas cuyo plazo de 30 días venció (B48, decisión 6). Del sistema. */
const tenantPurgeWorkJobSchema = z.object({});
/** Indicadores de Calidad (B39): cálculo de los automáticos y aviso de los manuales sin medir. */
const qmsIndicatorWorkJobSchema = z.object({});
/** PDF del informe de auditoría y del acta de revisión por la dirección (B39). Del sistema. */
const qmsPdfWorkJobSchema = z.object({});
const svcSlaWorkJobSchema = z.object({});
/**
 * Correos y plazos de las PQRSF y las encuestas (B29): acuse, respuesta, invitación a la encuesta y
 * avisos de «por vencer» y vencida. Es del sistema: recorre las empresas con trabajo.
 */
const svcCareWorkJobSchema = z.object({});
/** Acuse de los formularios del sitio con su enlace de baja (B41). Recorre las empresas con trabajo. */
const webSiteWorkJobSchema = z.object({});
/** Correos al titular y PDF de la entrega de sus datos (B42). Del sistema. */
const prvRequestWorkJobSchema = z.object({});
/** Avisos de plazo, desistimiento y retención de Privacidad (B42). Del sistema. */
const prvDailyWorkJobSchema = z.object({});

export type TenantJob = z.infer<typeof tenantJobSchema>;
export type ExampleEmailJob = z.infer<typeof exampleEmailJobSchema>;
export type AccountEmailJob = z.infer<typeof accountEmailJobSchema>;
export type AccountEmailPurpose = AccountEmailJob['purpose'];
export type FileScanJob = z.infer<typeof fileScanJobSchema>;
export type VersionRenderJob = z.infer<typeof versionRenderJobSchema>;

/** Cada trabajo: su cola, su nombre y el esquema de sus datos. */
export const JOBS = {
  exampleEmail: {
    queue: QUEUES.platform,
    name: 'platform.example-email',
    schema: exampleEmailJobSchema,
  },
  accountEmail: {
    queue: QUEUES.platform,
    name: 'iam.account-email',
    schema: accountEmailJobSchema,
  },
  auditChainCheck: {
    queue: QUEUES.platform,
    name: 'audit.chain-check',
    schema: auditChainCheckJobSchema,
  },
  fileScan: {
    queue: QUEUES.platform,
    name: 'doc.file-scan',
    schema: fileScanJobSchema,
  },
  versionRender: {
    queue: QUEUES.platform,
    name: 'doc.version-render',
    schema: versionRenderJobSchema,
  },
  wfOverdueCheck: {
    queue: QUEUES.platform,
    name: 'wf.overdue-check',
    schema: wfOverdueCheckJobSchema,
  },
  ntfDispatch: {
    queue: QUEUES.platform,
    name: 'ntf.dispatch',
    schema: ntfDispatchJobSchema,
  },
  docPdfRender: {
    queue: QUEUES.platform,
    name: 'doc.pdf-render',
    schema: docPdfRenderJobSchema,
  },
  docDispositionPropose: {
    queue: QUEUES.platform,
    name: 'doc.disposition-propose',
    schema: docDispositionProposeJobSchema,
  },
  docDispositionExecute: {
    queue: QUEUES.platform,
    name: 'doc.disposition-execute',
    schema: docDispositionExecuteJobSchema,
  },
  docTextExtract: {
    queue: QUEUES.platform,
    name: 'doc.text-extract',
    schema: docTextExtractJobSchema,
  },
  crmActivityRemind: {
    queue: QUEUES.platform,
    name: 'crm.activity-remind',
    schema: crmActivityRemindJobSchema,
  },
  crmQuoteWork: {
    queue: QUEUES.platform,
    name: 'crm.quote-work',
    schema: crmQuoteWorkJobSchema,
  },
  crmQuoteExpire: {
    queue: QUEUES.platform,
    name: 'crm.quote-expire',
    schema: crmQuoteExpireJobSchema,
  },
  ctrPdfRender: {
    queue: QUEUES.platform,
    name: 'ctr.pdf-render',
    schema: ctrPdfRenderJobSchema,
  },
  ctrFollowUp: {
    queue: QUEUES.platform,
    name: 'ctr.follow-up',
    schema: ctrFollowUpJobSchema,
  },
  sigWork: {
    queue: QUEUES.platform,
    name: 'sig.work',
    schema: sigWorkJobSchema,
  },
  sigFollowUp: {
    queue: QUEUES.platform,
    name: 'sig.follow-up',
    schema: sigFollowUpJobSchema,
  },
  prjAcceptanceWork: {
    queue: QUEUES.platform,
    name: 'prj.acceptance-work',
    schema: prjAcceptanceWorkJobSchema,
  },
  astLoanWork: {
    queue: QUEUES.platform,
    name: 'ast.loan-work',
    schema: astLoanWorkJobSchema,
  },
  hrRetention: {
    queue: QUEUES.platform,
    name: 'hr.retention',
    schema: hrRetentionJobSchema,
  },
  hrDailyWork: {
    queue: QUEUES.platform,
    name: 'hr.daily-work',
    schema: hrDailyWorkJobSchema,
  },
  hrAmendmentWork: {
    queue: QUEUES.platform,
    name: 'hr.amendment-work',
    schema: hrAmendmentWorkJobSchema,
  },
  hrCertificateMail: {
    queue: QUEUES.platform,
    name: 'hr.certificate-mail',
    schema: hrCertificateMailJobSchema,
  },
  hrDisciplinaryPdf: {
    queue: QUEUES.platform,
    name: 'hr.disciplinary-pdf',
    schema: hrDisciplinaryPdfJobSchema,
  },
  hrTrainingWork: {
    queue: QUEUES.platform,
    name: 'hr.training-work',
    schema: hrTrainingWorkJobSchema,
  },
  sstDailyWork: {
    queue: QUEUES.platform,
    name: 'sst.daily-work',
    schema: sstDailyWorkJobSchema,
  },
  sstBreakReminders: {
    queue: QUEUES.platform,
    name: 'sst.break-reminders',
    schema: sstBreakRemindersJobSchema,
  },
  qmsDailyWork: {
    queue: QUEUES.platform,
    name: 'qms.daily-work',
    schema: qmsDailyWorkJobSchema,
  },
  finParameterReminder: {
    queue: QUEUES.platform,
    name: 'fin.parameter-reminder',
    schema: finParameterReminderJobSchema,
  },
  innDailyWork: {
    queue: QUEUES.platform,
    name: 'inn.daily-work',
    schema: innDailyWorkJobSchema,
  },
  aiIndexWork: {
    queue: QUEUES.platform,
    name: 'ai.index-work',
    schema: aiIndexWorkJobSchema,
  },
  tenantExportWork: {
    queue: QUEUES.platform,
    name: 'core.tenant-export-work',
    schema: tenantExportWorkJobSchema,
  },
  tenantPurgeWork: {
    queue: QUEUES.platform,
    name: 'core.tenant-purge-work',
    schema: tenantPurgeWorkJobSchema,
  },
  qmsIndicatorWork: {
    queue: QUEUES.platform,
    name: 'qms.indicator-work',
    schema: qmsIndicatorWorkJobSchema,
  },
  qmsPdfWork: {
    queue: QUEUES.platform,
    name: 'qms.pdf-work',
    schema: qmsPdfWorkJobSchema,
  },
  svcSlaWork: {
    queue: QUEUES.platform,
    name: 'svc.sla-work',
    schema: svcSlaWorkJobSchema,
  },
  svcCareWork: {
    queue: QUEUES.platform,
    name: 'svc.care-work',
    schema: svcCareWorkJobSchema,
  },
  webSiteWork: {
    queue: QUEUES.platform,
    name: 'web.site-work',
    schema: webSiteWorkJobSchema,
  },
  prvRequestWork: {
    queue: QUEUES.platform,
    name: 'prv.request-work',
    schema: prvRequestWorkJobSchema,
  },
  prvDailyWork: {
    queue: QUEUES.platform,
    name: 'prv.daily-work',
    schema: prvDailyWorkJobSchema,
  },
} as const;

export type JobDefinition = (typeof JOBS)[keyof typeof JOBS];

const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

/**
 * Reintentos de todo trabajo: seis intentos con espera creciente (5, 10, 20, 40 y 80 segundos;
 * unos dos minutos y medio en total). Los terminados se guardan 7 días y los fallidos 30, para
 * revisarlos (numeral 10.7: alerta con trabajos fallidos sin reintento).
 */
export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 6,
  backoff: { type: 'exponential', delay: 5 * SECOND },
  removeOnComplete: { age: (7 * DAY) / SECOND, count: 1000 },
  removeOnFail: { age: (30 * DAY) / SECOND },
};
