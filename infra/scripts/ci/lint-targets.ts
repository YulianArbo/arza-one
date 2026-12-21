/**
 * Qué revisa ESLint en cada proceso (issue #170). Revisar todo el repositorio en un solo proceso
 * llegaba a 8,2 GB de memoria y la máquina de GitHub tiene unos 7. Cada carpeta de apps/ y
 * packages/ va en su propio proceso y al final los archivos de la raíz, sin esas dos carpetas: cada
 * archivo se revisa una sola vez, con la misma configuración (eslint.config.js).
 */
const WORKSPACES = ['apps', 'packages'] as const;

/** Argumentos de ESLint de cada proceso, en orden. `folders` da las carpetas de cada espacio. */
export function lintTargets(folders: (parent: string) => readonly string[]): string[][] {
  const workspaces = WORKSPACES.flatMap((parent) =>
    folders(parent)
      .filter((name) => !name.startsWith('.'))
      .map((name) => [`${parent}/${name}`]),
  );
  const rootFiles = ['.', ...WORKSPACES.flatMap((parent) => ['--ignore-pattern', `${parent}/**`])];
  return [...workspaces, rootFiles];
}

/** Nombre de la parte para el registro de la ejecución. */
export function targetLabel(target: readonly string[]): string {
  const [first = '.'] = target;
  return first === '.' ? 'archivos de la raíz' : first;
}
