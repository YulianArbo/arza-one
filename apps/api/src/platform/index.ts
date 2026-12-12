// Interfaz pública de la plataforma de la API para el worker (ADR-004): el worker reutiliza estas
// piezas y nunca importa archivos internos. Se publica como «@arza/api/platform».
export { systemClock, type Clock } from './clock/clock.js';
export { ConfigError, loadEnv } from './config/load-config.js';
export { checkSignatureKey, signatureKeyFields } from './config/signature-key-env.js';
export { configureSignatureKeys, signatureKeys, SignatureKeys } from './crypto/signature-keys.js';
export { DatabaseService } from './database/database.service.js';
export { DEMO_TENANTS, PLATFORM_TENANT } from './database/seed/seed-data.js';
export type { TenantContext, TenantTransaction } from './database/tenant-context.js';
export { REDACTED_PATHS } from './logging/logging.module.js';
export { pdfSealFromPkcs12, temporaryPdfSeal, type PdfSeal } from './pdf/pdf-seal.js';
export { JobQueue } from './queues/job-queue.js';
export {
  DEFAULT_JOB_OPTIONS,
  JOBS,
  QUEUES,
  type AccountEmailJob,
  type ExampleEmailJob,
  type FileScanJob,
  type VersionRenderJob,
  type JobDefinition,
  type TenantJob,
} from './queues/jobs.js';
export { SCHEDULED_JOBS } from './queues/scheduled-jobs.js';
export { errorReporterFor, NO_ERROR_REPORTER, type ErrorReporter } from './ops/error-reporter.js';
