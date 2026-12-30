'use client';

import dynamic from 'next/dynamic';
import type { JSX } from 'react';

import { FirstScreen, type ModuleScreen } from '../../components/app-shell/first-screen';

// Cada pantalla se descarga solo si es la que se muestra.
const ActivitiesPanel = dynamic(() =>
  import('./activities-panel').then((module) => module.ActivitiesPanel),
);
const ConsentsPanel = dynamic(() =>
  import('./consents-panel').then((module) => module.ConsentsPanel),
);
const IncidentsPanel = dynamic(() =>
  import('./incidents-panel').then((module) => module.IncidentsPanel),
);
const NoticesPanel = dynamic(() => import('./notices-panel').then((module) => module.NoticesPanel));
const ProcessorsPanel = dynamic(() =>
  import('./processors-panel').then((module) => module.ProcessorsPanel),
);
const RequestsPanel = dynamic(() =>
  import('./requests-panel').then((module) => module.RequestsPanel),
);

// Cookies no está en la lista: pide el mismo permiso que los avisos, que van antes.
const SCREENS: readonly ModuleScreen[] = [
  {
    title: 'Solicitudes de titulares',
    anyOf: ['privacy.request.manage'],
    Panel: RequestsPanel,
  },
  { title: 'Incidentes', anyOf: ['privacy.incident.manage'], Panel: IncidentsPanel },
  {
    title: 'Actividades de tratamiento',
    anyOf: ['privacy.activity.manage'],
    Panel: ActivitiesPanel,
  },
  { title: 'Avisos y versiones', anyOf: ['privacy.notice.manage'], Panel: NoticesPanel },
  { title: 'Autorizaciones', anyOf: ['privacy.consent.read'], Panel: ConsentsPanel },
  { title: 'Encargados', anyOf: ['privacy.processor.manage'], Panel: ProcessorsPanel },
];

/** Entrada de Privacidad: la primera pantalla que la persona puede usar. */
export function PrivacyHome(): JSX.Element | null {
  return <FirstScreen screens={SCREENS} />;
}
