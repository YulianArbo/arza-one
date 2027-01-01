// Capacitaciones internas (B53). Las pantallas existen, pero nadie debe llegar a ellas hasta que se
// pueda cargar y responder el cuestionario (paso 8): mientras tanto ningún menú ni botón las enlaza.
// Esto solo esconde los accesos; quién puede hacer qué lo decide siempre la API.

export function trainingsOpen(): boolean {
  return false;
}

export const LOAD_PATH = '/app/mi-espacio/capacitaciones-internas';
export const OWN_PATH = '/app/perfil/mis-capacitaciones';
export const TRAININGS = '/v1/hr/internal-trainings';
export const MY_TRAININGS = '/v1/hr/me/internal-trainings';
