import { JOBS } from './jobs.js';

// Trabajos programados del worker, aparte de las definiciones de los trabajos para que cada
// archivo quede corto. El worker los registra al arrancar.

/** Trabajos programados: el worker los registra al arrancar (expresión cron, hora de Bogotá). */
export const SCHEDULED_JOBS = [
  { id: 'audit.chain-check.daily', job: JOBS.auditChainCheck, pattern: '0 3 * * *' },
  // Cada 15 minutos: una tarea vencida escala al jefe inmediato a lo sumo un cuarto de hora después.
  { id: 'wf.overdue-check.quarter-hour', job: JOBS.wfOverdueCheck, pattern: '*/15 * * * *' },
  // Cada 15 segundos (el primer campo son los segundos): un aviso llega casi de inmediato.
  { id: 'ntf.dispatch.every-15-seconds', job: JOBS.ntfDispatch, pattern: '*/15 * * * * *' },
  // Cada 20 segundos: el PDF de un registro terminado queda listo casi de inmediato.
  { id: 'doc.pdf-render.every-20-seconds', job: JOBS.docPdfRender, pattern: '*/20 * * * * *' },
  // Cada día a las 6:10: si aún no existe la propuesta del mes y hay vencidos, la crea (una al mes).
  { id: 'doc.disposition-propose.daily', job: JOBS.docDispositionPropose, pattern: '10 6 * * *' },
  // Cada minuto: una propuesta aprobada se ejecuta y deja su acta en poco tiempo.
  {
    id: 'doc.disposition-execute.every-minute',
    job: JOBS.docDispositionExecute,
    pattern: '* * * * *',
  },
  // Cada minuto: una versión recién publicada se puede buscar por su texto poco después.
  { id: 'doc.text-extract.every-minute', job: JOBS.docTextExtract, pattern: '* * * * *' },
  // Cada minuto: el recordatorio de una actividad llega 30 minutos antes de su hora, a lo sumo uno
  // después.
  { id: 'crm.activity-remind.every-minute', job: JOBS.crmActivityRemind, pattern: '* * * * *' },
  // Cada 20 segundos: el PDF de una cotización aprobada y el correo de una enviada salen enseguida.
  { id: 'crm.quote-work.every-20-seconds', job: JOBS.crmQuoteWork, pattern: '*/20 * * * * *' },
  // Cada día a las 0:05: vencen las enviadas cuyo último día de vigencia fue ayer.
  { id: 'crm.quote-expire.daily', job: JOBS.crmQuoteExpire, pattern: '5 0 * * *' },
  // Cada 20 segundos: el PDF definitivo de un contrato o un otrosí aprobado queda listo enseguida.
  { id: 'ctr.pdf-render.every-20-seconds', job: JOBS.ctrPdfRender, pattern: '*/20 * * * * *' },
  // Cada día a las 6:15: alertas de vencimiento, fin de plazo y obligaciones, antes de la jornada.
  { id: 'ctr.follow-up.daily', job: JOBS.ctrFollowUp, pattern: '15 6 * * *' },
  // Cada 10 segundos: el código de seis números llega al correo casi de inmediato (vale diez minutos).
  { id: 'sig.work.every-10-seconds', job: JOBS.sigWork, pattern: '*/10 * * * * *' },
  // Cada día a las 7:00: recordatorios y vencimiento de los procesos de firma, antes de la jornada.
  { id: 'sig.follow-up.daily', job: JOBS.sigFollowUp, pattern: '0 7 * * *' },
  // Cada 20 segundos: el acta de una entrega sale a firma apenas su PDF está listo, y la respuesta
  // del cliente llega al proyecto poco después de que firma o devuelve.
  {
    id: 'prj.acceptance-work.every-20-seconds',
    job: JOBS.prjAcceptanceWork,
    pattern: '*/20 * * * * *',
  },
  // Cada 20 segundos: el comodato de un activo sale a firma apenas su PDF está listo, y la
  // asignación queda vigente poco después de que el colaborador firma (B34).
  { id: 'ast.loan-work.every-20-seconds', job: JOBS.astLoanWork, pattern: '*/20 * * * * *' },
  { id: 'hr.retention.daily', job: JOBS.hrRetention, pattern: '0 4 * * *' },
  // Cada día a las 0:05: las ausencias que terminaron quedan disfrutadas y la cuenta de quien se
  // retiró se desactiva apenas termina su último día laborado (B36, numeral 15.1).
  { id: 'hr.daily-work.daily', job: JOBS.hrDailyWork, pattern: '5 0 * * *' },
  // Cada minuto: la prórroga u otrosí firmado se aplica poco después de la firma o, si su fecha de
  // efecto es posterior, en la primera pasada de ese día.
  { id: 'hr.amendment-work.every-minute', job: JOBS.hrAmendmentWork, pattern: '0 * * * * *' },
  // Cada minuto: el certificado laboral de un retirado sale a su correo personal apenas su PDF
  // queda listo (B51, decisión 34).
  {
    id: 'hr.certificate-mail.every-minute',
    job: JOBS.hrCertificateMail,
    pattern: '30 * * * * *',
  },
  // Cada 20 segundos: la citación y la decisión de un proceso disciplinario quedan en PDF poco
  // después de que Talento humano cita o decide; el colaborador confirma la citación con su PDF
  // listo (B51, decisión 56).
  {
    id: 'hr.disciplinary-pdf.every-20-seconds',
    job: JOBS.hrDisciplinaryPdf,
    pattern: '*/20 * * * * *',
  },
  // Cada 30 segundos: se califican los cuestionarios que se quedaron sin tiempo y se genera el PDF del
  // informe de las capacitaciones cerradas (B53).
  {
    id: 'hr.training-work.every-30-seconds',
    job: JOBS.hrTrainingWork,
    pattern: '*/30 * * * * *',
  },
  // Cada día a las 6:00: SST recibe el recordatorio de cada accidente sin reportar a la ARL, las
  // evaluaciones médicas que vencen en 30 días y las actividades vencidas del plan (B37).
  { id: 'sst.daily-work.daily', job: JOBS.sstDailyWork, pattern: '0 6 * * *' },
  // Cada minuto: el recordatorio de la pausa activa llega a la hora sugerida o un minuto después (B53).
  { id: 'sst.break-reminders.every-minute', job: JOBS.sstBreakReminders, pattern: '* * * * *' },
  // Cada día a las 6:15: las acciones de calidad vencidas sin ejecutar escalan a su responsable, a
  // Calidad y a la Dirección; el aviso se repite cada 7 días (B38, decisión 11).
  { id: 'qms.daily-work.daily', job: JOBS.qmsDailyWork, pattern: '15 6 * * *' },
  // Cada lunes a las 6:45: Finanzas recibe el recordatorio de los parámetros tributarios y laborales
  // por autorizar y, desde el 15 de diciembre, de los que cambian el 1 de enero (B52, etapa 5).
  {
    id: 'fin.parameter-reminder.mondays',
    job: JOBS.finParameterReminder,
    pattern: '45 6 * * 1',
  },
  // Cada día a las 6:30: los indicadores automáticos del periodo que cerró se calculan y, desde el
  // día 5, el responsable de un indicador manual sin medir recibe el aviso (B39, decisión 7).
  { id: 'qms.indicator-work.daily', job: JOBS.qmsIndicatorWork, pattern: '30 6 * * *' },
  // Cada 30 segundos: el informe de una auditoría emitida y el acta aprobada quedan en PDF (B39).
  { id: 'qms.pdf-work.every-30-seconds', job: JOBS.qmsPdfWork, pattern: '*/30 * * * * *' },
  // Cada día a las 6:45: el responsable de una marca a seis meses de vencer o de un dominio a 60
  // días recibe la tarea de renovarlo, y lo vencido queda vencido (B40, decisión 6).
  { id: 'inn.daily-work.daily', job: JOBS.innDailyWork, pattern: '45 6 * * *' },
  // Cada 5 minutos: un documento publicado entra al índice del asistente, y uno que dejó de estar
  // vigente o pasó a restringido sale de él, a lo sumo cinco minutos después de su texto (B47).
  { id: 'ai.index-work.every-5-minutes', job: JOBS.aiIndexWork, pattern: '*/5 * * * *' },
  // Cada 5 minutos: la exportación que pidió la Dirección queda lista a lo sumo cinco minutos
  // después, más lo que tarde en armarse; las que cumplieron 7 días se borran (B48).
  {
    id: 'core.tenant-export-work.every-5-minutes',
    job: JOBS.tenantExportWork,
    pattern: '*/5 * * * *',
  },
  // Cada día a las 2:30: se borran las empresas cuyo plazo de eliminación venció (B48).
  { id: 'core.tenant-purge-work.daily', job: JOBS.tenantPurgeWork, pattern: '30 2 * * *' },
  // Cada 5 minutos: la alerta del 80 % y la del plazo vencido llegan a lo sumo cinco minutos tarde,
  // y los tiquetes resueltos que nadie reabrió se cierran (B28).
  { id: 'svc.sla-work.every-5-minutes', job: JOBS.svcSlaWork, pattern: '*/5 * * * *' },
  // Cada 30 segundos: el acuse de una PQRSF y la encuesta de un tiquete resuelto llegan casi de
  // inmediato; los avisos de plazo, a lo sumo medio minuto tarde (B29).
  { id: 'svc.care-work.every-30-seconds', job: JOBS.svcCareWork, pattern: '*/30 * * * * *' },
  // Cada 30 segundos: el acuse de un formulario del sitio llega casi de inmediato (B41).
  { id: 'web.site-work.every-30-seconds', job: JOBS.webSiteWork, pattern: '*/30 * * * * *' },
  // Cada 30 segundos: la constancia, el requerimiento, la prórroga y la respuesta llegan al titular
  // casi de inmediato, y el PDF de la entrega de sus datos queda listo (B42).
  { id: 'prv.request-work.every-30-seconds', job: JOBS.prvRequestWork, pattern: '*/30 * * * * *' },
  // Cada día a las 7:00: avisos de plazo al Oficial, cierre por desistimiento y retención de las
  // cookies y de los formularios del sitio (B42, decisiones 4, 10 y 11).
  { id: 'prv.daily-work.daily', job: JOBS.prvDailyWork, pattern: '0 7 * * *' },
] as const;
