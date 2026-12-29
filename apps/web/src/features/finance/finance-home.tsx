'use client';

import { EmptyState } from '@arza/ui';
import { Construction } from 'lucide-react';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RequirePermission, usePermissions } from '../session/permissions';
import { BudgetExecutionCard } from './budget-execution-card';

// Portada de Finanzas (B22B, boceto 11). B23 dejó los parámetros tributarios, B31 la facturación y
// los recaudos y B32 el presupuesto, los gastos, la caja menor, la conciliación, la certificación
// de costos y el cierre con exportación contable. La cartera avanzada sigue pendiente de reglas
// («Disponible pronto», B22A).

export function FinanceHome(): JSX.Element {
  const { can } = usePermissions();
  return (
    <RequirePermission
      anyOf={[
        'finance.invoice.read',
        'finance.budget.read',
        'finance.tax_parameter.manage',
        'finance.ledger.read',
        'finance.expense.manage',
      ]}
    >
      <div className="flex flex-col gap-5">
        <PageHeader title="Finanzas" description="Ejecución del presupuesto aprobado del año." />
        {can('finance.budget.read') ? <BudgetExecutionCard /> : null}
        <EmptyState
          icon={<Construction />}
          title="Cartera por edades: disponible pronto"
          description="La cartera por edades, el deterioro y la programación de cobros requieren reglas aprobadas."
        />
      </div>
    </RequirePermission>
  );
}
