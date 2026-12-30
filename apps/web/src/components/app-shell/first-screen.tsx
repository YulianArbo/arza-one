'use client';

import { ForbiddenState } from '@arza/ui';
import type { ComponentType, JSX } from 'react';

import { HrBlock } from '../../features/hr/hr-block';
import { usePermissions } from '../../features/session/permissions';

/** Una pantalla del módulo y quién puede abrirla (basta con un permiso, igual que en su ruta). */
export interface ModuleScreen {
  readonly title: string;
  readonly anyOf: readonly string[];
  readonly Panel: ComponentType;
}

/**
 * Portada sin tarjetas de accesos (D5, 29/12/2026): muestra la primera pantalla permitida del
 * módulo como una sección. A las demás se llega por el menú lateral.
 */
export function FirstScreen(props: {
  readonly screens: readonly ModuleScreen[];
}): JSX.Element | null {
  const permissions = usePermissions();
  if (!permissions.ready) return null;
  const first = props.screens.find((screen) => screen.anyOf.some((code) => permissions.can(code)));
  if (first === undefined) return <ForbiddenState />;
  return (
    <HrBlock id="primera-pantalla" title={first.title}>
      <first.Panel />
    </HrBlock>
  );
}
