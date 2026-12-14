import {
  runPrivacyDailyIn,
  runPrivacyWork,
  tenantsWithPrivacyDailyWork,
  type PrivacyWorkDependencies,
} from '@arza/api/privacy';
import { purgeExpiredAiRequests } from '@arza/api/ai';
import { purgeExpiredAccessLogs } from '@arza/api/iam';
import { anonymizeExpiredSubmissions } from '@arza/api/web';

export type PrivacyJobDependencies = PrivacyWorkDependencies &
  Parameters<typeof runPrivacyDailyIn>[0];

/**
 * Correos al titular de su solicitud y PDF de la entrega de sus datos (B42). Repetirlo no cambia
 * nada; si el correo o Gotenberg no responden, lo pendiente queda para la siguiente pasada.
 */
export async function processPrivacyWork(
  deps: PrivacyJobDependencies,
): ReturnType<typeof runPrivacyWork> {
  return runPrivacyWork(deps);
}

export interface PrivacyDailyJobResult {
  readonly alerts: number;
  readonly desisted: number;
  readonly cookiesPurged: number;
  readonly formsAnonymized: number;
  readonly sessionsPurged: number;
  readonly loginAttemptsPurged: number;
  readonly aiRequestsPurged: number;
}

/**
 * El trabajo diario de Privacidad en cada empresa con algo pendiente (B42): avisos de plazo,
 * desistimiento, cookies de más de tres años y formularios del sitio de más de dos años. Además,
 * la retención de los registros técnicos: sesiones e intentos de ingreso de más de dos años y usos
 * del asistente de más de tres. Cada módulo borra o vuelve anónimas sus propias tablas: Privacidad
 * no las toca.
 */
export async function processPrivacyDailyWork(
  deps: PrivacyJobDependencies,
): Promise<PrivacyDailyJobResult> {
  const total = { alerts: 0, desisted: 0, cookiesPurged: 0, formsAnonymized: 0 };
  for (const tenantId of await tenantsWithPrivacyDailyWork(deps.database, deps.clock.now())) {
    const result = await runPrivacyDailyIn(deps, tenantId);
    total.alerts += result.alerts;
    total.desisted += result.desisted;
    total.cookiesPurged += result.cookiesPurged;
    total.formsAnonymized += await anonymizeExpiredSubmissions(deps, tenantId);
  }
  const access = await purgeExpiredAccessLogs(deps);
  return {
    ...total,
    sessionsPurged: access.sessions,
    loginAttemptsPurged: access.attempts,
    aiRequestsPurged: await purgeExpiredAiRequests(deps),
  };
}
