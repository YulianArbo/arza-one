import { CONTRIBUTION_VALUES } from './parameter-seed-contributions.js';
import { LABOR_VALUES } from './parameter-seed-labor.js';
import { TAX_VALUES } from './parameter-seed-taxes.js';
import type { SeedParameter } from './parameter-seed-types.js';

// Valores iniciales de los parámetros tributarios y laborales (B52, etapa 5), con las normas
// consultadas el 26/12/2026. Entran «por autorizar»: ninguno rige hasta que Finanzas lo aprueba.
// Los que no se pudieron leer en la fuente oficial, o cuya norma aún no sale, llevan `tentative`.

export const PARAMETER_SEED: readonly SeedParameter[] = [
  ...TAX_VALUES,
  ...LABOR_VALUES,
  ...CONTRIBUTION_VALUES,
];
