import { Inject, Injectable } from '@nestjs/common';
import {
  BREAK_FORMS,
  breakRecordState,
  type AttachBreakEvidence,
  type BreakRecord,
  type ReportPeriod,
} from '@arza/contracts';

import type { AppAbility } from '../../../platform/access/ability.js';
import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { EXCEL_MIME, type ExcelFile } from '../../../platform/http/excel-file.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  addDays,
  bogotaToday,
  fromCalendarDate,
  monthText,
  reportColumns,
  reportFile,
  type ReportTable,
} from '../../core/index.js';
import { FileStorage, reportFormat, storeGeneratedFile } from '../../doc/index.js';
import { recordViews } from './break-control.js';
import { sstInvalid, type SstActor } from './sst-support.js';
import { completePlanItem, openPlanItem } from './work-plan.js';

// Registro de asistencia a pausas activas en Excel (B53, RE-SST-002) y su uso como evidencia del
// plan anual. Lleva lo mismo que la pantalla de Control; nunca lo que alguien prefiere evitar. La
// constancia es la cuenta con la que ingresó la persona: no es una firma.

const HEADERS = [
  'N.º',
  'Fecha',
  'Hora de inicio',
  'Hora de fin',
  'Nombre completo',
  'Documento',
  'Cargo',
  'Área / proceso',
  'Vínculo',
  'Sede',
  'Actividad',
  'Minutos',
  'Forma de registro',
  'Estado',
  'Constancia',
] as const;

/** El formato pide T, C o V: en ARZA ONE solo marcan pausas los trabajadores. */
const WORKER = 'T';

const TIME = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function rowOf(record: BreakRecord, index: number): (string | null)[] {
  return [
    String(index + 1),
    record.date,
    TIME.format(new Date(record.started_at)),
    TIME.format(new Date(record.finished_at)),
    record.employee.name,
    record.document ?? 'N/A',
    record.position,
    record.area,
    WORKER,
    record.site ?? 'N/A',
    record.activity,
    String(record.minutes),
    BREAK_FORMS[record.form],
    breakRecordState(record),
    'Cuenta de ARZA ONE',
  ];
}

/** Último día del mes «AAAA-MM». */
function monthEnd(period: string): string {
  const nextMonth = addDays(`${period}-01`, 31).slice(0, 7);
  return addDays(`${nextMonth}-01`, -1);
}

async function breaksTable(tx: TenantTransaction, period: string): Promise<ReportTable> {
  const rows = await tx.sstBreak.findMany({
    where: {
      onDate: {
        gte: fromCalendarDate(`${period}-01`),
        lte: fromCalendarDate(monthEnd(period)),
      },
      status: { in: ['done', 'voided'] },
      deletedAt: null,
    },
    orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
  });
  return {
    columns: reportColumns(HEADERS, { Fecha: 'date', 'N.º': 'number', Minutos: 'number' }),
    rows: (await recordViews(tx, rows)).map(rowOf),
  };
}

export interface EvidenceCaller {
  readonly principal: Principal;
  readonly ability: AppAbility;
  readonly meta: RequestMeta;
}

@Injectable()
export class BreakReports {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FileStorage) private readonly storage: FileStorage,
  ) {}

  async month(
    caller: Pick<EvidenceCaller, 'principal' | 'meta'>,
    { period }: ReportPeriod,
  ): Promise<ExcelFile> {
    return this.database.withTenant(caller.principal, async (tx) =>
      this.file(tx, caller, period, await breaksTable(tx, period)),
    );
  }

  /** Genera el registro de un mes terminado y lo deja como evidencia de la actividad del plan. */
  async attach(caller: EvidenceCaller, version: number, input: AttachBreakEvidence): Promise<void> {
    const { principal, meta } = caller;
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    const today = bogotaToday(actor.at);
    if (!hasUnconditionalPermission(caller.ability, 'sst.plan.manage')) throw permissionDenied();
    if (input.period >= today.slice(0, 7)) {
      throw sstInvalid('Solo sirve de evidencia un mes que ya terminó.');
    }
    if (input.done_on > today) throw sstInvalid('La fecha de realización no puede ser futura.');
    const target = { id: input.work_plan_item_id, version };
    const file = await this.database.withTenant(principal, async (tx) => {
      if ((await openPlanItem(tx, target.id)).version !== version) throw versionConflict();
      const table = await breaksTable(tx, input.period);
      if (table.rows.length === 0) throw sstInvalid('Ese mes no tiene pausas registradas.');
      return this.file(tx, caller, input.period, table);
    });
    await storeGeneratedFile(
      { database: this.database, clock: this.clock, storage: this.storage },
      { ...principal, ...file, mimeType: EXCEL_MIME },
      async (tx, fileId) => {
        await completePlanItem(tx, actor, target, {
          done_on: input.done_on,
          evidence_file_id: fileId,
        });
        return true;
      },
    );
  }

  private async file(
    tx: TenantTransaction,
    caller: Pick<EvidenceCaller, 'principal' | 'meta'>,
    period: string,
    table: ReportTable,
  ): Promise<ExcelFile> {
    const format = await reportFormat(tx, 'active_breaks');
    const actor = { ...caller, at: this.clock.now() };
    return reportFile(tx, actor, {
      key: 'active_breaks',
      filters: monthText(period),
      table,
      format,
    });
  }
}
