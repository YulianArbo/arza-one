'use client';

import type { JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { HrBlock } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { OrgChartsSection } from './org-charts-section';
import { PositionsSection } from './positions-section';
import { useOrgUnits, usePositions } from './queries';
import { UnitsSection, type StructureLists } from './units-section';

function StructureView({ lists }: { readonly lists: StructureLists }): JSX.Element {
  const canManage = usePermissions().can('core.org.manage');
  return (
    <div className="flex flex-col gap-8">
      <HrBlock id="organigrama" title="Organigrama">
        <OrgChartsSection positions={lists.positions} units={lists.units} />
      </HrBlock>
      <UnitsSection lists={lists} canManage={canManage} />
      <PositionsSection lists={lists} canManage={canManage} />
    </div>
  );
}

/** Organigrama, procesos y cargos (ficha 17.1), armados con las mismas dos consultas. */
export function StructurePanel(): JSX.Element {
  const units = useOrgUnits();
  const positions = usePositions();
  return (
    <QueryState query={units} loadingLabel="Cargando los procesos">
      {(unitList) => (
        <QueryState query={positions} loadingLabel="Cargando los cargos">
          {(positionList) => (
            <StructureView lists={{ units: unitList.data, positions: positionList.data }} />
          )}
        </QueryState>
      )}
    </QueryState>
  );
}
