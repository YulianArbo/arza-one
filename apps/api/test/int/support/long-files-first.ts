import { BaseSequencer, type TestSpecification } from 'vitest/node';

/**
 * Archivos que tardan varios minutos aunque el archivo en sí sea corto: el recorrido de
 * auditoría llama una por una más de 600 rutas de escritura (5 a 6 minutos en GitHub).
 */
const LONG_FILES = ['test/int/audit/write-routes-audited.int.test.ts'];

function isLong(spec: TestSpecification): boolean {
  return LONG_FILES.some((file) => spec.moduleId.endsWith(file));
}

/**
 * Vitest empieza por los archivos más grandes porque en GitHub no guarda cuánto tardó cada uno.
 * El recorrido de auditoría es pequeño y quedaba de último, corriendo solo mientras los otros
 * workers ya habían terminado. Empezarlo primero lo reparte con el resto (issue #170).
 */
export class LongFilesFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    const sorted = await super.sort(files);
    return [...sorted.filter(isLong), ...sorted.filter((spec) => !isLong(spec))];
  }
}
