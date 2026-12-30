'use client';

import dynamic from 'next/dynamic';
import type { JSX } from 'react';

import { FirstScreen, type ModuleScreen } from '../../components/app-shell/first-screen';

// Cada pantalla se descarga solo si es la que se muestra.
const AnnouncementsPanel = dynamic(() =>
  import('../announcements/announcements-panel').then((module) => module.AnnouncementsPanel),
);
const OutputTemplatesContent = dynamic(() =>
  import('../forms/output-templates').then((module) => module.OutputTemplatesContent),
);
const TemplateEditor = dynamic(() =>
  import('../notifications/template-editor').then((module) => module.TemplateEditor),
);
const CatalogsPanel = dynamic(() =>
  import('../organization/catalogs-panel').then((module) => module.CatalogsPanel),
);
const SequencesPanel = dynamic(() =>
  import('../organization/sequences-panel').then((module) => module.SequencesPanel),
);
const StructurePanel = dynamic(() =>
  import('../organization/structure-panel').then((module) => module.StructurePanel),
);
const PlatformTenants = dynamic(() =>
  import('../tenancy/platform-tenants').then((module) => module.PlatformTenants),
);
const DefinitionsList = dynamic(() =>
  import('../workflows/definitions-list').then((module) => module.DefinitionsList),
);
const AccessReviewPanel = dynamic(() =>
  import('./access-review').then((module) => module.AccessReviewPanel),
);
const CompanyScreen = dynamic(() =>
  import('./company-screen').then((module) => module.CompanyScreen),
);
const DelegationsPanel = dynamic(() =>
  import('./delegations-panel').then((module) => module.DelegationsPanel),
);
const RoleList = dynamic(() => import('./role-list').then((module) => module.RoleList));
const UsersScreen = dynamic(() => import('./users-screen').then((module) => module.UsersScreen));

// En el orden del menú lateral. Las pantallas que piden el mismo permiso que una anterior no están.
const SCREENS: readonly ModuleScreen[] = [
  { title: 'Usuarios', anyOf: ['iam.user.read'], Panel: UsersScreen },
  { title: 'Roles y permisos', anyOf: ['iam.role.read'], Panel: RoleList },
  { title: 'Delegaciones', anyOf: ['iam.delegation.manage'], Panel: DelegationsPanel },
  { title: 'Revisión de accesos', anyOf: ['iam.access_review.read'], Panel: AccessReviewPanel },
  { title: 'Flujos', anyOf: ['wf.definition.manage'], Panel: DefinitionsList },
  { title: 'Plantillas de aviso', anyOf: ['ntf.template.manage'], Panel: TemplateEditor },
  {
    title: 'Plantillas de salida',
    anyOf: ['doc.form_template.manage'],
    Panel: OutputTemplatesContent,
  },
  { title: 'Empresa y sedes', anyOf: ['core.tenant.read'], Panel: CompanyScreen },
  { title: 'Procesos, cargos y organigrama', anyOf: ['core.org.read'], Panel: StructurePanel },
  { title: 'Catálogos', anyOf: ['core.parameter.read'], Panel: CatalogsPanel },
  { title: 'Consecutivos', anyOf: ['core.sequence.manage'], Panel: SequencesPanel },
  { title: 'Comunicados', anyOf: ['core.announcement.manage'], Panel: AnnouncementsPanel },
  {
    title: 'Empresas de la plataforma',
    anyOf: ['platform.tenant.read'],
    Panel: PlatformTenants,
  },
];

/** Entrada de Administración: la primera pantalla que la persona puede usar. */
export function AdminHome(): JSX.Element | null {
  return <FirstScreen screens={SCREENS} />;
}
