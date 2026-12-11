'use client';

import { Select, cn } from '@arza/ui';
import type { JSX } from 'react';

import { parseTheme, type Theme } from '../../lib/theme/theme';
import { useTheme } from '../../lib/theme/theme-provider';

// Selector de apariencia de la vitrina (ajuste de la vitrina, 12/2026). Usa el mismo estado del
// tema que el resto de ARZA ONE: se aplica al elegir y solo se recuerda si el visitante aceptó
// las cookies de preferencias (B41, decisión 6).

const OPTIONS: readonly { readonly value: Theme; readonly label: string }[] = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'system', label: 'Sistema' },
];

export function SiteThemeSelect(props: {
  readonly id: string;
  readonly className?: string;
}): JSX.Element {
  const { theme, setTheme } = useTheme();
  return (
    <div className={cn('flex items-center gap-2', props.className)}>
      <label htmlFor={props.id} className="text-nav font-medium sm:max-xl:sr-only">
        Apariencia
      </label>
      <Select
        id={props.id}
        value={theme}
        onChange={(event) => {
          setTheme(parseTheme(event.target.value));
        }}
        className="h-11 w-auto pr-8 sm:h-9"
      >
        {OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
