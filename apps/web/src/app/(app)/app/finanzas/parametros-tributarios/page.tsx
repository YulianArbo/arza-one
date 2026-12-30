import type { Metadata } from 'next';
import type { JSX } from 'react';

import { PageHeader } from '../../../../../components/app-shell/page-header';
import { TaxParametersPanel } from '../../../../../features/finance/tax-parameters-panel';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Parámetros tributarios y laborales' };

export default function TaxParametersPage(): JSX.Element {
  return (
    <RequirePermission anyOf={['finance.tax_parameter.manage', 'finance.tax_parameter.approve']}>
      <div className="flex flex-col gap-5">
        <PageHeader
          title="Parámetros tributarios y laborales"
          description="Impuestos, retenciones, salarios, recargos y aportes, con su norma. Una persona carga el valor y otra lo autoriza."
        />
        <TaxParametersPanel />
      </div>
    </RequirePermission>
  );
}
