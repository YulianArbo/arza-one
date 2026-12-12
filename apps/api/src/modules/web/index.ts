// Interfaz pública del sitio (M17, B41). Identidad pregunta por los términos de la plataforma
// mediante PLATFORM_TERMS_GATE; todo envío comercial consulta antes la lista de bajas. Se publica
// también como «@arza/api/web» para el worker, que envía el acuse de los formularios.
export { WebModule } from './interface/web.module.js';
export { seedSiteDemo, seedSiteTexts } from './application/site-seed.js';
export { siteContentFor, type SiteContent } from './application/site-answers.js';
export { siteTenantId } from './application/web-support.js';
export { isUnsubscribed, mayContactCommercially } from './application/submissions.js';
export { anonymizeExpiredSubmissions } from './application/site-personal-data.js';
export { legalTextsWithoutConcept } from './application/legal-readiness.js';
export {
  sendSiteMail,
  sendSiteMailIn,
  type SiteMail,
  type SiteWorkDependencies,
} from './application/site-work.js';
