// Interfaz pública de la gestión documental (M03). El worker analiza los archivos con
// scanUploadedFile, convierte las versiones a PDF con renderVersionPdf (B18), genera los PDF de
// los registros diligenciados y las copias de consulta con renderPendingPdfs (B20), y propone y
// ejecuta la disposición final y extrae el texto para la búsqueda (B21); Proyectos llena el acta
// FT-TEC-001 y la lista FT-TEC-002 (B27); los demás módulos usan este índice, nunca las tablas doc_.
export { DocModule } from './interface/doc.module.js';
export { ProfileImagesModule } from './interface/profile-images.module.js';
export {
  FileNotReadyError,
  scanUploadedFile,
  type FileScanDependencies,
  type FileScanResult,
} from './application/file-scan.js';
export { scanWithClamav, type ScanVerdict } from './infrastructure/clamav-scanner.js';
export { fileStorageFrom } from './infrastructure/file-storage.js';
export { seedDocFolders } from './application/doc-seed.js';
export { seedDocWorkflows } from './application/doc-workflows.js';
export { seedDocForms } from './application/form-seed.js';
export { seedRetentionDemo } from './application/retention-demo-seed.js';
export {
  DOC_PARTY_LOOKUP,
  type DocParty,
  type DocPartyLookup,
} from './application/party-lookup.js';
export {
  renderVersionPdf,
  type VersionRenderDependencies,
  type VersionRenderResult,
} from './application/version-render.js';
export {
  renderPendingPdfs,
  renderTenantPdfs,
  type PdfRenderDependencies,
  type PdfRenderResult,
} from './application/pdf-render.js';
export {
  proposeMonthlyDispositions,
  type MonthlyProposalDependencies,
} from './application/disposition-proposals.js';
export {
  executeApprovedDispositions,
  type DispositionExecutionDependencies,
} from './application/disposition-execution.js';
export {
  extractPendingTexts,
  type TextExtractionDependencies,
} from './application/text-extraction.js';
export { extractPdfText } from './infrastructure/pdf-text.js';
export {
  convertHtmlWithGotenberg,
  convertWithGotenberg,
  mergeWithGotenberg,
  stampWithGotenberg,
} from './infrastructure/gotenberg-converter.js';
export {
  AttachedFileLinks,
  attachedFiles,
  attachablePdfForSignature,
  disposeAttachedFile,
  isAttachableFile,
  openAvailableFile,
  type AttachedFile,
  type OpenedFile,
} from './application/attached-files.js';
export {
  documentIdentity,
  institutionalFrame,
  type PrintedFormat,
} from './application/document-identity.js';
export { isOfficialWordPublished, officialWordDocument } from './application/word-templates.js';
export { storeGeneratedFile, storePdf as storeGeneratedPdf } from './application/generated-pdf.js';
export {
  isFormPublished,
  isPrivateFormReady,
  recordSystemForm,
  systemFormPdf,
  type SystemFormInput,
  type SystemFormPdf,
  type SystemFormRecord,
} from './application/system-forms.js';
export { EMPLOYMENT_CERTIFICATE_CODE } from './domain/priority-forms.js';
export { CODE_REVIEW_CODE, TECHNICAL_DELIVERY_CODE } from './domain/code-review-form.js';
export { LOAN_CONTRACT_CODE } from './domain/loan-contract-form.js';
export { VIABILITY_CODE } from './domain/viability-form.js';
export { FileStorage } from './infrastructure/file-storage.js';
export { FilesUseCase } from './application/files.js';
export { documentFigures, type DocumentFigures } from './application/go-live-figures.js';
export { documentReviewFigures } from './application/dashboard-figures.js';
export {
  assistantCandidates,
  assistantDocument,
  indexableVersions,
  tenantsWithReadyTexts,
  versionText,
  type AssistantDocument,
  type IndexableVersion,
} from './application/assistant-sources.js';
export { anyOfTerms } from './domain/search-terms.js';
export { storageUsedMb } from './application/storage-usage.js';
export {
  designatableByCode,
  designatedReading,
  type DesignatedReading,
} from './application/designated-documents.js';
export { AcknowledgementsUseCase } from './application/acknowledgements.js';
export { VersionDownloadsUseCase } from './application/version-downloads.js';
export { reportFormat } from './application/report-format.js';
