import { act, renderHook } from '@testing-library/react';
import { globSync } from 'node:fs';
import { join } from 'node:path';
import type { AnimationEvent } from 'react';
import { describe, expect, it } from 'vitest';

import { moduleFor } from './module-look';
import { parentModuleFor } from './navigation';
import { useModuleEntrance } from './use-module-entrance';

const PAGES = globSync('**/page.tsx', {
  cwd: join(import.meta.dirname, '../../app/(app)/app'),
}).map((file) => ['/app', ...file.split(/[\\/]/u).slice(0, -1)].join('/'));

describe('módulo de cada dirección', () => {
  it('sale del menú; Mi perfil tiene el suyo y lo demás es de toda la plataforma', () => {
    expect(moduleFor('/app')).toBe('inicio');
    expect(moduleFor('/app/compras/solicitudes')).toBe('compras');
    expect(moduleFor('/app/perfil/sesiones')).toBe('perfil');
    expect(moduleFor('/app/avisos')).toBe('toda-la-plataforma');
  });

  it('toda pantalla interna tiene «Volver a»', () => {
    const inner = PAGES.filter((path) => path.split('/').length > 3);
    expect(inner.length).toBeGreaterThan(50);
    expect(inner.filter((path) => parentModuleFor(path) === undefined)).toEqual([]);
  });
});

describe('entrada de un módulo', () => {
  it('corre una vez al llegar y vuelve a correr solo en otro módulo', () => {
    const hook = renderHook(({ module }) => useModuleEntrance(module), {
      initialProps: { module: 'compras' },
    });
    const end = (animationName: string): void => {
      act(() => {
        hook.result.current.onAnimationEnd({ animationName } as AnimationEvent);
      });
    };
    end('arza-slide');
    expect(hook.result.current['data-entering']).toBe('module');
    end('arza-band-stripe');
    expect(hook.result.current['data-entering']).toBeUndefined();
    hook.rerender({ module: 'compras' });
    expect(hook.result.current['data-entering']).toBeUndefined();
    hook.rerender({ module: 'calidad' });
    expect(hook.result.current['data-entering']).toBe('module');
  });
});
