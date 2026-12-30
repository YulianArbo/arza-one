'use client';

import { useState, type JSX, type ReactNode } from 'react';

import { cn } from '../lib/cn.js';

export interface ChangeMarkProps {
  /** Lo que se vigila, por ejemplo el estado o la versión del registro. */
  readonly value: string | number | null;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}

/**
 * La franja del color del módulo pasa una vez sobre el dato cuando cambia. No corre al llegar ni al
 * pintar de nuevo con el mismo valor.
 */
export function ChangeMark({ value, className, children }: ChangeMarkProps): JSX.Element {
  const [seen, setSeen] = useState({ value, changes: 0 });
  if (seen.value !== value) setSeen({ value, changes: seen.changes + 1 });
  return (
    <div className={cn('relative', className)}>
      {children}
      {seen.changes === 0 ? null : (
        <span key={seen.changes} aria-hidden="true" className="arza-change-mark" />
      )}
    </div>
  );
}
