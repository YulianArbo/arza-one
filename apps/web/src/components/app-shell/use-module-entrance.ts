'use client';

import { useState, type AnimationEvent } from 'react';

interface ModuleEntrance {
  /** «module» mientras corre la entrada; después, sin valor. */
  readonly 'data-entering': 'module' | undefined;
  readonly onAnimationEnd: (event: AnimationEvent) => void;
}

/**
 * Entrada de un módulo: el plano azul noche se retira una vez al llegar a otro módulo. Entre
 * pantallas del mismo módulo, o cuando los datos se actualizan, no se repite.
 */
export function useModuleEntrance(module: string): ModuleEntrance {
  const [state, setState] = useState({ module, entering: true });
  if (state.module !== module) setState({ module, entering: true });
  return {
    'data-entering': state.entering ? 'module' : undefined,
    onAnimationEnd: (event) => {
      if (event.animationName === 'arza-band-stripe') setState({ module, entering: false });
    },
  };
}
