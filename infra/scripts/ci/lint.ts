// Uso: pnpm lint — ESLint con cero advertencias, por partes para no pasar la memoria de la máquina
// de GitHub (issue #170). Las partes las decide lint-targets.ts.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { lintTargets, targetLabel } from './lint-targets.ts';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
// La API, la parte más grande, usa unos 5 GB.
const NODE_OPTIONS = '--max-old-space-size=6144';
// ESLint se ejecuta con el mismo Node: en Windows, Node no puede abrir por su nombre los comandos de
// node_modules/.bin, que son archivos .cmd.
const eslintPackage = createRequire(import.meta.url).resolve('eslint/package.json');
const ESLINT = join(dirname(eslintPackage), 'bin/eslint.js');

function folders(parent: string): string[] {
  return readdirSync(join(REPO_ROOT, parent), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function lint(target: readonly string[]): boolean {
  process.stdout.write(`\nESLint: ${targetLabel(target)}\n`);
  const result = spawnSync(process.execPath, [ESLINT, ...target, '--max-warnings', '0'], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: { ...process.env, NODE_OPTIONS },
  });
  return result.status === 0;
}

// Revisa todas las partes aunque una falle, para ver todos los problemas de una vez.
const results = lintTargets(folders).map(lint);
process.exitCode = results.every(Boolean) ? 0 : 1;
