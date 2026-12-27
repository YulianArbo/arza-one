import { Inject, Injectable } from '@nestjs/common';
import {
  CONTRACT_KINDS,
  CONTRACT_STATUSES,
  REPORT_MAX_ROWS,
  type ReportRange,
} from '@arza/contracts';

import type { AppAbility } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { dateFilter, rangeText, reportFile, type ReportCell } from '../../core/index.js';
import { commercialParties } from '../../party/index.js';
import { visibleContracts } from './contract-records.js';
import { peopleNames } from './contract-support.js';
import { summaryView } from './contract-views.js';

/** Contratos con clientes y terceros en Excel (B52, etapa 6): solo los que la persona puede ver. */
@Injectable()
export class ContractReport {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async file(
    caller: { principal: Principal; ability: AppAbility; meta: RequestMeta },
    range: ReportRange,
  ): Promise<ExcelFile> {
    const { principal, ability, meta } = caller;
    return this.database.withTenant(principal, async (tx) => {
      const rows = await contractRows(tx, { principal, ability }, range);
      return reportFile(
        tx,
        { principal, meta, at: this.clock.now() },
        { key: 'contracts', filters: `inicio ${rangeText(range)}`, table: { columns, rows } },
      );
    });
  }
}

async function contractRows(
  tx: TenantTransaction,
  viewer: { readonly principal: Principal; readonly ability: AppAbility },
  range: ReportRange,
): Promise<ReportCell[][]> {
  const contracts = await tx.ctrContract.findMany({
    where: {
      deletedAt: null,
      startsOn: dateFilter(range),
      AND: [visibleContracts(viewer.principal, viewer.ability)],
    },
    orderBy: [{ startsOn: 'asc' }, { code: 'asc' }],
    take: REPORT_MAX_ROWS + 1,
  });
  const [parties, names] = await Promise.all([
    commercialParties(
      tx,
      contracts.map(({ partyId }) => partyId),
    ),
    peopleNames(
      tx,
      contracts.map(({ responsibleId }) => responsibleId),
    ),
  ]);
  return contracts.map((contract) => {
    const view = summaryView(contract, parties, names);
    return [
      view.code,
      CONTRACT_KINDS[view.kind],
      view.title,
      view.party.name,
      CONTRACT_STATUSES[view.status],
      view.starts_on,
      view.ends_on,
      view.value,
      view.responsible?.name ?? null,
    ];
  });
}

const columns = [
  { header: 'Código' },
  { header: 'Tipo' },
  { header: 'Título' },
  { header: 'Cliente o tercero' },
  { header: 'Estado' },
  { header: 'Inicio', kind: 'date' },
  { header: 'Terminación', kind: 'date' },
  { header: 'Valor antes de IVA', kind: 'money' },
  { header: 'Responsable' },
] as const;
