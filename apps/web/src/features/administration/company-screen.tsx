import type { JSX } from 'react';

import { SitesPanel } from '../organization/sites-panel';
import { TenantForm } from '../organization/tenant-form';
import { BrandingPanel } from '../tenancy/branding-panel';
import { TenantExportsSection } from '../tenancy/tenant-exports-panel';

/** Empresa, marca, sedes y exportación: la misma pantalla en su ruta y en la portada. */
export function CompanyScreen(): JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <TenantForm />
      <BrandingPanel />
      <SitesPanel />
      <TenantExportsSection />
    </div>
  );
}
