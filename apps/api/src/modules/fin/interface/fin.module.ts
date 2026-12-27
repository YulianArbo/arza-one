import { Inject, Module } from '@nestjs/common';

import { DocModule } from '../../doc/index.js';
import { AccountingUseCase } from '../application/accounting.js';
import { BudgetsUseCase } from '../application/budgets.js';
import { CostCertificationsUseCase } from '../application/cost-certifications.js';
import { ExpensesUseCase } from '../application/expenses.js';
import { FinanceReports } from '../application/finance-reports.js';
import { InvoicesUseCase } from '../application/invoices.js';
import { PettyCashUseCase } from '../application/petty-cash.js';
import { ReconciliationsUseCase } from '../application/reconciliations.js';
import { TaxParameterChangesUseCase } from '../application/tax-parameter-changes.js';
import { TaxParametersUseCase } from '../application/tax-parameters.js';
import { FinanceSupportLinks } from '../application/support-links.js';
import { FinanceSupportLinksController } from './support-links.controller.js';
import { AccountingController } from './accounting.controller.js';
import { BudgetsController } from './budgets.controller.js';
import { ExpensesController } from './expenses.controller.js';
import { FinanceReportsController } from './finance-reports.controller.js';
import { InvoicesController } from './invoices.controller.js';
import { TaxParametersController } from './tax-parameters.controller.js';
import { PersonalDataRegistry } from '../../privacy/index.js';
import { FIN_PERSONAL_DATA } from '../application/fin-personal-data.js';

/**
 * M10 Finanzas. Los parámetros tributarios se adelantaron en B23; facturas, notas crédito y
 * recaudos se incorporan en B31; presupuesto, gastos, caja menor, conciliación, certificación de
 * costos, cierre de periodo y exportación contable en B32.
 */
@Module({
  imports: [DocModule],
  controllers: [
    TaxParametersController,
    InvoicesController,
    BudgetsController,
    ExpensesController,
    AccountingController,
    FinanceSupportLinksController,
    FinanceReportsController,
  ],
  providers: [
    TaxParametersUseCase,
    TaxParameterChangesUseCase,
    InvoicesUseCase,
    BudgetsUseCase,
    ExpensesUseCase,
    PettyCashUseCase,
    ReconciliationsUseCase,
    CostCertificationsUseCase,
    AccountingUseCase,
    FinanceSupportLinks,
    FinanceReports,
  ],
})
export class FinModule {
  /** Le presta a Privacidad lo que este módulo guarda de cada titular (B42). */
  constructor(@Inject(PersonalDataRegistry) registry: PersonalDataRegistry) {
    registry.register(FIN_PERSONAL_DATA);
  }
}
