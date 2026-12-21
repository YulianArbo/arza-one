import { describe, expect, it } from 'vitest';

import { lintTargets, targetLabel } from './lint-targets.ts';

const FOLDERS: Record<string, string[]> = {
  apps: ['api', 'web', '.turbo'],
  packages: ['ui'],
};

describe('ESLint por partes', () => {
  const targets = lintTargets((parent) => FOLDERS[parent] ?? []);

  it('revisa cada carpeta de apps y packages en su propio proceso, sin las ocultas', () => {
    expect(targets.slice(0, -1)).toEqual([['apps/api'], ['apps/web'], ['packages/ui']]);
  });

  it('termina con los archivos de la raíz sin volver a revisar apps ni packages', () => {
    expect(targets.at(-1)).toEqual([
      '.',
      '--ignore-pattern',
      'apps/**',
      '--ignore-pattern',
      'packages/**',
    ]);
  });

  it('nombra cada parte en el registro', () => {
    expect(targetLabel(['apps/api'])).toBe('apps/api');
    expect(targetLabel(['.', '--ignore-pattern', 'apps/**'])).toBe('archivos de la raíz');
  });
});
