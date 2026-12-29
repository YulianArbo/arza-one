import type { SiteService } from '@arza/contracts';
import { cn } from '@arza/ui';
import type { JSX } from 'react';

// Íconos propios de la vitrina (12/2026): trazo de 1,8 con puntas y uniones redondeadas, 24 × 24.

const PATHS = {
  right: 'M4 12h15M13 6l6 6-6 6',
  left: 'M20 12H5M11 6l-6 6 6 6',
  up: 'M12 20V5M6 11l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8.5 5.5v13M15.5 5.5v13',
  close: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 8h16M4 16h16',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  phone:
    'M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z',
  chat: 'M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z',
  mail: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 7.5 12 13l8.5-5.5',
  place:
    'M12 21s7-6 7-11.5a7 7 0 1 0-14 0C5 15 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  custom_software: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  digital_consulting: 'M4 20V11M10 20V5M16 20v-6M2 20h20M15 6l3-3 3 3',
  cloud: 'M7 18h10.5a4 4 0 0 0 .3-8A6 6 0 0 0 6.2 9.3 4.4 4.4 0 0 0 7 18z',
  saas: 'M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5',
  support:
    'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1zM17 20c0 1.5-2 2-5 2',
} as const satisfies Record<SiteService, string> & Record<string, string>;

export type SiteIconName = keyof typeof PATHS;

/** Un trazo de 24 × 24; siempre acompaña a un texto o a una etiqueta accesible. */
export function SiteStroke(props: {
  readonly path: string;
  readonly className?: string;
}): JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('size-4 shrink-0', props.className)}
    >
      <path d={props.path} />
    </svg>
  );
}

export function SiteIcon(props: {
  readonly name: SiteIconName;
  readonly className?: string;
}): JSX.Element {
  return <SiteStroke path={PATHS[props.name]} className={cn(props.className)} />;
}

/** La flecha de los botones y enlaces: avanza al pasar el cursor. */
export function GoIcon(): JSX.Element {
  return <SiteIcon name="right" className="site-go" />;
}
