import { Module, type OnModuleInit } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { CONFIG } from '../../../platform/config/config.module.js';
import type { Env } from '../../../platform/config/env-schema.js';
import { VALKEY } from '../../../platform/valkey/valkey.module.js';
import { AcknowledgementsUseCase } from '../application/acknowledgements.js';
import { AttachedFileLinks } from '../application/attached-files.js';
import { ChangeRequestsUseCase } from '../application/change-requests.js';
import { DispositionsUseCase } from '../application/dispositions.js';
import { DocumentSearchUseCase } from '../application/document-search.js';
import { followDocWorkflows } from '../application/doc-workflows.js';
import { FILE_LINKS_BASE_URL, FileLinkIssuer } from '../application/file-link-issuer.js';
import { DocumentLinksUseCase } from '../application/document-links.js';
import { DocumentsUseCase } from '../application/documents.js';
import { FilesUseCase, OFFICE_CONVERTER, type OfficeConverter } from '../application/files.js';
import { FormRecordsUseCase } from '../application/form-records.js';
import { FormTemplatesUseCase } from '../application/form-templates.js';
import { FoldersUseCase } from '../application/folders.js';
import { MasterListUseCase } from '../application/master-list.js';
import { OutputTemplatesUseCase } from '../application/output-templates.js';
import { RetentionRulesUseCase } from '../application/retention-rules.js';
import { VersionActionsUseCase } from '../application/version-actions.js';
import { VersionDownloadsUseCase } from '../application/version-downloads.js';
import { VersionsUseCase } from '../application/versions.js';
import { FileLinks } from '../infrastructure/file-links.js';
import { FileStorage, fileStorageFrom } from '../infrastructure/file-storage.js';
import { convertWithGotenberg } from '../infrastructure/gotenberg-converter.js';
import { AcknowledgementsController } from './acknowledgements.controller.js';
import { ChangeRequestsController } from './change-requests.controller.js';
import { DispositionsController } from './dispositions.controller.js';
import { DocumentsController } from './documents.controller.js';
import { FileLinksController } from './file-links.controller.js';
import { FilesController } from './files.controller.js';
import { FoldersController } from './folders.controller.js';
import { FormRecordsController } from './form-records.controller.js';
import { FormTemplatesController } from './form-templates.controller.js';
import { MasterListController } from './master-list.controller.js';
import { OutputTemplatesController } from './output-templates.controller.js';
import { RetentionRulesController } from './retention-rules.controller.js';
import { VersionsController } from './versions.controller.js';

/** Espera máxima por la copia en PDF de un Word o un Excel: hay una persona esperando. */
const VIEW_TIMEOUT_MS = 60_000;

function officeConverter(config: Env): OfficeConverter {
  const gotenberg = { url: config.GOTENBERG_URL, timeoutMs: VIEW_TIMEOUT_MS };
  return async (source) => convertWithGotenberg(gotenberg, source);
}

/**
 * M03 Gestión documental. Desde B14: archivos en el almacenamiento privado, con antivirus,
 * huella SHA-256, lista blanca de tipos y enlaces temporales de subida y descarga. Desde B16
 * entrega a los adjuntos de otros módulos el enlace de descarga (AttachedFileLinks). Desde B18:
 * carpetas y expedientes, documentos con su código, versiones con su ciclo y su PDF, vínculos con
 * otros registros y el registro de accesos. Los terceros llegan por el puerto DOC_PARTY_LOOKUP.
 * Desde B19: Solicitud de Acción Documental, trámite de las versiones en el motor de flujos (el
 * módulo sigue sus pasos, ADR-023), constancia de lectura y Listado Maestro. Desde B20: formatos
 * digitales con su esquema versionado, registros diligenciados con su aprobación en el motor de
 * flujos y plantillas de salida HTML y Word; el worker genera los PDF. Desde B21: tabla de
 * retención (RE-SGC-005), propuesta mensual de disposición con su trámite y su acta, y búsqueda de
 * texto completo; el worker propone, ejecuta las propuestas aprobadas y extrae el texto de los PDF.
 * Desde B54: ver un archivo en el navegador, con Word y Excel como copia en PDF (ADR-031).
 */
@Module({
  controllers: [
    FilesController,
    FileLinksController,
    FoldersController,
    DocumentsController,
    VersionsController,
    ChangeRequestsController,
    MasterListController,
    AcknowledgementsController,
    FormTemplatesController,
    FormRecordsController,
    OutputTemplatesController,
    RetentionRulesController,
    DispositionsController,
  ],
  providers: [
    FilesUseCase,
    FoldersUseCase,
    DocumentsUseCase,
    VersionsUseCase,
    VersionActionsUseCase,
    VersionDownloadsUseCase,
    DocumentLinksUseCase,
    ChangeRequestsUseCase,
    MasterListUseCase,
    AcknowledgementsUseCase,
    FormTemplatesUseCase,
    FormRecordsUseCase,
    OutputTemplatesUseCase,
    RetentionRulesUseCase,
    DispositionsUseCase,
    DocumentSearchUseCase,
    FileLinkIssuer,
    AttachedFileLinks,
    { provide: FileStorage, useFactory: fileStorageFrom, inject: [CONFIG] },
    { provide: FileLinks, useFactory: (valkey: Redis) => new FileLinks(valkey), inject: [VALKEY] },
    { provide: FILE_LINKS_BASE_URL, useFactory: (config: Env) => config.API_URL, inject: [CONFIG] },
    { provide: OFFICE_CONVERTER, useFactory: officeConverter, inject: [CONFIG] },
  ],
  exports: [
    AttachedFileLinks,
    FilesUseCase,
    FileStorage,
    AcknowledgementsUseCase,
    VersionDownloadsUseCase,
  ],
})
export class DocModule implements OnModuleInit {
  onModuleInit(): void {
    followDocWorkflows();
  }
}
