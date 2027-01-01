'use client';

import { PageHeader, SectionTabs } from '@arza/ui';
import type { JSX } from 'react';

import { BreaksAdjustments } from './sst-breaks-adjustments';
import { BreaksControl } from './sst-breaks-control';
import { BreaksMaterial } from './sst-breaks-material';
import { BreaksProgram } from './sst-breaks-program';

/** Seguridad y salud › Pausas activas (B53). */
export function SstBreaks(): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Pausas activas"
        description="Programe las pausas, publique las rutinas y deje el registro como evidencia."
      />
      <SectionTabs
        label="Pausas activas"
        tabs={[
          { id: 'control', label: 'Control', content: () => <BreaksControl /> },
          { id: 'material', label: 'Material', content: () => <BreaksMaterial /> },
          { id: 'programa', label: 'Programa', content: () => <BreaksProgram /> },
          { id: 'ajustes', label: 'Ajustes pedidos', content: () => <BreaksAdjustments /> },
        ]}
      />
    </div>
  );
}
