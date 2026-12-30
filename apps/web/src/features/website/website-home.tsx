'use client';

import dynamic from 'next/dynamic';
import type { JSX } from 'react';

import { FirstScreen, type ModuleScreen } from '../../components/app-shell/first-screen';

// Cada pantalla se descarga solo si es la que se muestra.
const EntriesPanel = dynamic(() => import('./entries-panel').then((module) => module.EntriesPanel));
const LegalTextsPanel = dynamic(() =>
  import('./legal-texts-panel').then((module) => module.LegalTextsPanel),
);
const PagesPanel = dynamic(() => import('./pages-panel').then((module) => module.PagesPanel));
const SubmissionsPanel = dynamic(() =>
  import('./submissions-panel').then((module) => module.SubmissionsPanel),
);

// Las demás pantallas piden el mismo permiso que una de estas, que va antes.
const SCREENS: readonly ModuleScreen[] = [
  { title: 'Páginas del sitio', anyOf: ['web.page.manage'], Panel: PagesPanel },
  {
    title: 'Proyectos del sitio',
    anyOf: ['web.entry.read'],
    Panel: () => <EntriesPanel kind="project" />,
  },
  {
    title: 'Textos legales',
    anyOf: ['web.legal_text.manage', 'web.legal_text.publish'],
    Panel: LegalTextsPanel,
  },
  { title: 'Formularios recibidos', anyOf: ['web.submission.read'], Panel: SubmissionsPanel },
];

/** Entrada de «Sitio web»: la primera pantalla que la persona puede usar. */
export function WebsiteHome(): JSX.Element | null {
  return <FirstScreen screens={SCREENS} />;
}
