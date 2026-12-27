import {
  applyDecorators,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiResponse } from '@nestjs/swagger';
import { REPORTS, type ReportKey } from '@arza/contracts';

import { RequirePermission } from '../access/access.decorators.js';

// Rutas que responden un libro de Excel (B52, etapa 6). El tipo va en el archivo y no en la ruta:
// un error debe seguir respondiendo JSON.

export const EXCEL_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface ExcelFile {
  readonly fileName: string;
  readonly content: Buffer;
}

export function excelResponse(file: ExcelFile): StreamableFile {
  return new StreamableFile(file.content, {
    type: EXCEL_MIME,
    disposition: `attachment; filename="${file.fileName}"`,
    length: file.content.length,
  });
}

/** Documenta en el OpenAPI una ruta que entrega el reporte en Excel. */
export function ApiExcelFile(): MethodDecorator {
  return applyDecorators(
    ApiProduces(EXCEL_MIME),
    ApiResponse({ status: HttpStatus.OK, description: 'Libro de Excel con el formato oficial' }),
  );
}

/** Ruta de un reporte del controlador «v1/reports», con el permiso y el título de su definición. */
export function ReportRoute(key: ReportKey): MethodDecorator {
  const { path, permission, title, code } = REPORTS[key];
  return applyDecorators(
    RequirePermission(permission),
    Post(path.replace('/v1/reports/', '')),
    HttpCode(HttpStatus.OK),
    Header('Cache-Control', 'no-store'),
    ApiOperation({
      summary: `Descargar en Excel: ${title}`,
      description: `Formato ${code ?? 'sin código asignado'}. La descarga queda en el historial y en la auditoría.`,
    }),
    ApiExcelFile(),
  );
}
