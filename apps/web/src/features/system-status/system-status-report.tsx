'use client';

import {
  HEALTH_COMPONENTS,
  type ComponentStatus,
  type HealthComponent,
  type HealthResponse,
  type VersionResponse,
} from '@arza/contracts';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  FactList,
  HighlightCard,
} from '@arza/ui';
import { CircleCheck, CircleX, RotateCw, TriangleAlert } from 'lucide-react';
import type { JSX } from 'react';

import { HrBlock, HrRows } from '../hr/hr-block';

const ENVIRONMENT_LABELS: Record<VersionResponse['environment'], string> = {
  local: 'Local',
  staging: 'Pruebas',
  production: 'Producción',
};

const COMPONENT_LABELS: Record<HealthComponent, string> = {
  database: 'Base de datos',
  queues: 'Colas y caché',
  files: 'Archivos',
};

export interface SystemStatusReportProps {
  version: VersionResponse;
  health: HealthResponse;
  onRefresh: () => void;
}

export function SystemStatusReport({
  version,
  health,
  onRefresh,
}: SystemStatusReportProps): JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      <OverallAlert health={health} />
      <VersionCard version={version} />
      <ComponentsCard health={health} />
      <Button variant="outline" className="self-start" onClick={onRefresh}>
        <RotateCw aria-hidden="true" />
        Actualizar
      </Button>
    </div>
  );
}

function OverallAlert({ health }: { health: HealthResponse }): JSX.Element {
  if (health.status === 'ok') {
    return (
      <Alert tone="success">
        <CircleCheck aria-hidden="true" />
        <AlertTitle>Todo funciona</AlertTitle>
        <AlertDescription>La API y las piezas de las que depende responden.</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert tone="warning">
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>Hay piezas que no responden</AlertTitle>
      <AlertDescription>
        Algunas funciones pueden fallar. Revise el detalle y avise al responsable técnico.
      </AlertDescription>
    </Alert>
  );
}

function VersionCard({ version }: { version: VersionResponse }): JSX.Element {
  return (
    <HighlightCard title="Versión de la API">
      <FactList
        facts={[
          { label: 'Versión', value: version.version },
          { label: 'Ambiente', value: ENVIRONMENT_LABELS[version.environment] },
          { label: 'Commit', value: version.commit },
        ]}
      />
    </HighlightCard>
  );
}

function ComponentsCard({ health }: { health: HealthResponse }): JSX.Element {
  return (
    <HrBlock id="piezas" title="Piezas del sistema">
      <HrRows
        label="Piezas del sistema"
        items={HEALTH_COMPONENTS}
        empty=""
        keyOf={(component) => component}
        rowOf={(component) => ({
          title: COMPONENT_LABELS[component],
          status: <StatusBadge status={health.checks[component]} />,
          mark: health.checks[component],
        })}
      />
    </HrBlock>
  );
}

function StatusBadge({ status }: { status: ComponentStatus }): JSX.Element {
  return status === 'up' ? (
    <Badge tone="success">
      <CircleCheck aria-hidden="true" />
      Responde
    </Badge>
  ) : (
    <Badge tone="destructive">
      <CircleX aria-hidden="true" />
      No responde
    </Badge>
  );
}
