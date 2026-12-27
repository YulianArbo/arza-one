import { Inject, Injectable } from '@nestjs/common';
import {
  employeeDetailResponseSchema,
  employeeSchema,
  onboardingSupportRequired,
  type ContractPreparation,
  type DownloadLinkResponse,
  type Employee,
  type EmployeeDetail,
  type RecordView,
} from '@arza/contracts';

import type {
  HrContract,
  HrEmployee,
  HrOnboardingTask,
  Prisma,
} from '../../../generated/prisma/client.js';
import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { employmentSignatureSnapshot } from '../../contract/index.js';
import {
  catalogLabels,
  positionsById,
  sitesById,
  toCalendarDate,
  type SiteSummary,
} from '../../core/index.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { peopleById } from '../../iam/index.js';
import { candidateParties } from '../../party/index.js';
import { missingBeforeSigning } from '../domain/signature-readiness.js';
import {
  downloadableContract,
  latestContract,
  notFound,
  scope,
  type Viewer,
} from './contract-access.js';
import { preparationView } from './contract-terms-store.js';
import { auditView } from './employee-access-log.js';
import { contractFile, contractView, readableSignature } from './employee-contract-view.js';
import { recordHeader, type RecordHeader } from './employee-record-header.js';
import { fileOverview } from './employee-file-store.js';

type SignatureSnapshot = NonNullable<Awaited<ReturnType<typeof employmentSignatureSnapshot>>>;

/** Catálogo de las bandas salariales (decisión 8 del B35). */
export const SALARY_BANDS = 'hr_salary_bands';

interface DetailSource {
  readonly row: HrEmployee;
  readonly employee: Employee | undefined;
  readonly contract: HrContract | null;
  readonly signature: SignatureSnapshot | null;
  readonly preparation: ContractPreparation | null;
  readonly file: Awaited<ReturnType<typeof fileOverview>> | null;
  readonly tasks: readonly HrOnboardingTask[];
  readonly people: Awaited<ReturnType<typeof peopleById>>;
  readonly seesFile: boolean;
  readonly bands: ReadonlyMap<string, string>;
  readonly header: RecordHeader;
}

function siteRef(sites: ReadonlyMap<string, SiteSummary>, siteId: string | null): Employee['site'] {
  if (siteId === null) return null;
  return { id: siteId, name: sites.get(siteId)?.name ?? 'Sede no disponible' };
}

async function views(tx: TenantTransaction, rows: HrEmployee[]): Promise<Employee[]> {
  const people = await candidateParties(
    tx,
    rows.map(({ partyId }) => partyId),
  );
  const positions = await positionsById(
    tx,
    rows.map(({ positionId }) => positionId),
  );
  const sites = await sitesById(
    tx,
    rows.flatMap(({ siteId }) => (siteId === null ? [] : [siteId])),
  );
  return rows.map((row) => {
    const person = people.get(row.partyId);
    return employeeSchema.parse({
      id: row.id,
      name:
        person === undefined
          ? 'Persona no disponible'
          : `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim(),
      position: {
        id: row.positionId,
        name: positions.get(row.positionId)?.name ?? 'Cargo no disponible',
      },
      hire_date: toCalendarDate(row.hireDate),
      contract_type: row.contractType,
      work_mode: row.workMode,
      status: row.status,
      origin: row.origin,
      user_id: row.userId,
      candidate_id: row.candidateId,
      has_photo: row.photoFileId !== null,
      site: siteRef(sites, row.siteId),
      version: row.version,
    });
  });
}

/** Datos del colaborador, contrato, expediente e inducción que alimentan la ficha. */
async function detailSource(
  tx: TenantTransaction,
  cipher: FieldCipher,
  viewer: Viewer,
  id: string,
): Promise<DetailSource> {
  const seesFile = hasUnconditionalPermission(viewer.ability, 'hr.file.read');
  const row = await tx.hrEmployee.findFirst({ where: { ...scope(viewer), id } });
  if (row === null) throw notFound();
  const [employee] = await views(tx, [row]);
  const contract = await latestContract(tx, id);
  const signature = await readableSignature(tx, viewer, contract);
  const preparation = seesFile ? await preparationView(tx, cipher, row, contract) : null;
  const file = seesFile ? await fileOverview(tx, row) : null;
  const tasks = seesFile
    ? await tx.hrOnboardingTask.findMany({
        where: { employeeId: id, deletedAt: null },
        orderBy: [{ dueOn: 'asc' }, { kind: 'asc' }],
      })
    : [];
  const people = await peopleById(
    tx,
    tasks.flatMap(({ responsibleId }) => (responsibleId === null ? [] : [responsibleId])),
  );
  const bands = await catalogLabels(tx, SALARY_BANDS);
  const header = await recordHeader(tx, row);
  const labor = { contract, signature, preparation };
  return { row, employee, ...labor, file, tasks, people, seesFile, bands, header };
}

function onboardingView(source: DetailSource, id: string) {
  return source.tasks.map((task) => ({
    id: task.id,
    employee: { id, name: source.employee?.name ?? 'Colaborador' },
    kind: task.kind,
    title: task.task,
    responsible:
      task.responsibleId === null
        ? null
        : {
            id: task.responsibleId,
            name: source.people.get(task.responsibleId)?.displayName ?? 'Responsable',
          },
    due_on: toCalendarDate(task.dueOn),
    done_on: task.doneOn === null ? null : toCalendarDate(task.doneOn),
    note: task.note,
    support_required: onboardingSupportRequired(task.kind),
    has_support: task.supportFileId !== null,
    version: task.version,
  }));
}

/** Lo que falta para la firma de la Dirección, para quien ve la historia laboral (decisión 23). */
function pendingBeforeSigning(source: DetailSource): string[] {
  if (source.file === null || source.contract?.status !== 'in_signature') return [];
  return missingBeforeSigning(source.file.entries);
}

function detailPayload(viewer: Viewer, source: DetailSource) {
  const seesSalary = hasUnconditionalPermission(viewer.ability, 'hr.salary.read');
  return {
    employee: source.employee,
    ...source.header,
    email:
      source.seesFile || source.row.userId === viewer.principal.userId
        ? source.row.workEmail
        : null,
    contract:
      source.contract === null
        ? null
        : {
            ...contractView(
              source.contract,
              source.signature,
              source.preparation,
              seesSalary,
              viewer,
            ),
            salary_band_label:
              source.bands.get(source.contract.salaryBand) ?? source.contract.salaryBand,
            pending_before_signing: pendingBeforeSigning(source),
          },
    file: source.file?.entries ?? null,
    file_result: source.file?.result ?? null,
    onboarding: onboardingView(source, source.row.id),
  };
}

function listScope(viewer: Viewer): Prisma.HrEmployeeWhereInput {
  if (hasUnconditionalPermission(viewer.ability, 'hr.employee.list')) return scope(viewer);
  const { tenantId, userId } = viewer.principal;
  const own = { userId };
  const pending = hasUnconditionalPermission(viewer.ability, 'hr.employee.manage');
  return { tenantId, deletedAt: null, OR: pending ? [own, { status: 'pending' }] : [own] };
}

@Injectable()
export class EmployeeRecords {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
  ) {}

  /**
   * La planta completa es de la Dirección (B52). Talento Humano ve las vinculaciones pendientes,
   * que son su trabajo en curso, y cualquier otra persona, solo su ficha.
   */
  async list(viewer: Viewer): Promise<Employee[]> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const rows = await tx.hrEmployee.findMany({
        where: listScope(viewer),
        orderBy: [{ hireDate: 'desc' }, { id: 'asc' }],
      });
      return views(tx, rows);
    });
  }

  /** La ficha; al abrir la de otra persona queda registrada la consulta (B52). */
  async detail(
    viewer: Viewer,
    meta: RequestMeta,
    id: string,
    view: RecordView,
  ): Promise<EmployeeDetail> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const source = await detailSource(tx, this.cipher, viewer, id);
      if (source.row.userId !== viewer.principal.userId) {
        const actor = { ...viewer.principal, at: this.clock.now(), meta };
        await auditView(tx, actor, id, view);
      }
      return employeeDetailResponseSchema.parse(detailPayload(viewer, source));
    });
  }

  async contractLink(viewer: Viewer, meta: RequestMeta, id: string): Promise<DownloadLinkResponse> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const { contract } = await downloadableContract(tx, viewer, id, { ownerToo: true });
      const pdf = await contractFile(tx, contract);
      if (pdf === null) throw notFound();
      return this.links.issue(tx, viewer.principal, pdf, meta);
    });
  }

  /** Certificado de evidencias de la firma electrónica del contrato (B51, decisión 26). */
  async evidenceLink(viewer: Viewer, meta: RequestMeta, id: string): Promise<DownloadLinkResponse> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const { contract, envelopeId } = await downloadableContract(tx, viewer, id, {
        ownerToo: false,
      });
      if (envelopeId === null) throw notFound();
      const signature = await employmentSignatureSnapshot(tx, {
        contractId: contract.id,
        envelopeId,
      });
      const evidence = signature?.evidenceFileId ?? null;
      if (evidence === null) throw notFound();
      return this.links.issue(tx, viewer.principal, evidence, meta);
    });
  }
}
