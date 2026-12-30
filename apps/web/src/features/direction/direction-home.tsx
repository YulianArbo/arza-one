'use client';

import { PageHeader } from '@arza/ui';
import type { JSX } from 'react';

import { Board } from './direction-board';
import { useDirectionSections } from './direction-nav';
import { ObjectiveAdmin } from './direction-objectives';
import { Scorecard } from './direction-scorecard';

// Dirección (M16, B46): tablero gerencial, cuadro de mando, tablero de cumplimiento y normograma.
// Cada persona ve las partes que su rol le permite.

/** La portada abre el primer tablero que la persona puede ver. */
export function DirectionHome(): JSX.Element {
  const first = useDirectionSections()[0]?.key;
  if (first === 'executive') return <ExecutivePage />;
  return first === 'scorecard' ? <ScorecardPage /> : <CompliancePage />;
}

export function ExecutivePage(): JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tablero gerencial"
        description="Ventas, cartera, proyectos en riesgo, satisfacción de los clientes y cumplimiento legal."
      />
      <Board board="executive" />
    </div>
  );
}

export function CompliancePage(): JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tablero de cumplimiento"
        description="Accesos, funciones en conflicto, tareas vencidas, documentos por revisar y requisitos legales."
      />
      <Board board="compliance" />
    </div>
  );
}

export function ScorecardPage(): JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cuadro de mando"
        description="Los objetivos del plan estratégico por perspectiva, con sus indicadores y si cumplen la meta."
      />
      <Scorecard />
      <ObjectiveAdmin />
    </div>
  );
}
