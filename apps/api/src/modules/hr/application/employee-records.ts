import { Inject, Injectable } from '@nestjs/common';
import {
  employeeDetailResponseSchema,
  employeeSchema,
  onboardingSupportRequired,
  type DownloadLinkResponse,
  type Employee,
  type EmployeeDetail,
} from '@arza/contracts';

import type { HrContract, HrEmployee, HrOnboardingTask } from '../../../generated/prisma/client.js';
import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { employmentSignatureSnapshot } from '../../contract/index.js';
import {
  bogotaToday,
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
  managesContract,
  notFound,
  scope,
  type Viewer,
} from './contract-access.js';
import { fileOverview } from './employee-file-store.js';
import { registeredPdf } from './registration-records.js';

type SignatureSnapshot = NonNullable<Awaited<ReturnType<typeof employmentSignatureSnapshot>>>;

/** Catálogo de las bandas salariales (decisión 8 del B35). */
export const SALARY_BANDS = 'hr_salary_bands';

interface DetailSource {
  readonly row: HrEmployee;
  readonly employee: Employee | undefined;
  readonly contract: HrContract | null;
  readonly signature: SignatureSnapshot | null;
  readonly file: Awaited<ReturnType<typeof fileOverview>> | null;
  readonly tasks: readonly HrOnboardingTask[];
  readonly people: Awaited<ReturnType<typeof peopleById>>;
  readonly seesFile: boolean;
  readonly bands: ReadonlyMap<string, string>;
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

/** Firma visible para quien puede ver el expediente o firma el contrato como empresa. */
async function readableSignature(
  tx: TenantTransaction,
  viewer: Viewer,
  contract: HrContract | null,
): Promise<SignatureSnapshot | null> {
  if (contract === null) return null;
  const envelopeId = contract.envelopeId;
  if (envelopeId === null) return null;
  if (!managesContract(viewer, contract)) return null;
  return employmentSignatureSnapshot(tx, { contractId: contract.id, envelopeId });
}

/** Datos del colaborador, contrato, expediente e inducción que alimentan la ficha. */
async function detailSource(
  tx: TenantTransaction,
  viewer: Viewer,
  id: string,
): Promise<DetailSource> {
  const seesFile = hasUnconditionalPermission(viewer.ability, 'hr.file.read');
  const row = await tx.hrEmployee.findFirst({ where: { ...scope(viewer), id } });
  if (row === null) throw notFound();
  const [employee] = await views(tx, [row]);
  const contract = await latestContract(tx, id);
  const signature = await readableSignature(tx, viewer, contract);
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
  return { row, employee, contract, signature, file, tasks, people, seesFile, bands };
}

function contractView(
  contract: HrContract,
  signature: SignatureSnapshot | null,
  seesSalary: boolean,
  viewer: Viewer,
) {
  const sealedAt = signature?.sealStatus === 'ready' ? signature.completedAt : null;
  return {
    id: contract.id,
    type: contract.type,
    record_code: contract.recordCode,
    envelope_code: contract.envelopeCode,
    starts_on: toCalendarDate(contract.startsOn),
    ends_on: contract.endsOn === null ? null : toCalendarDate(contract.endsOn),
    salary_band: contract.salaryBand,
    salary_band_label: contract.salaryBand,
    salary: seesSalary ? contract.salary.toFixed(2) : null,
    status: sealedAt === null ? contract.status : 'signed',
    signers: signature?.signers.map(({ name, role, status }) => ({ name, role, status })) ?? [],
    sign_by: contract.signBy === null ? null : toCalendarDate(contract.signBy),
    signed_on:
      sealedAt === null
        ? contract.signedOn === null
          ? null
          : toCalendarDate(contract.signedOn)
        : bogotaToday(sealedAt),
    closed_reason: signature?.closedReason ?? contract.closedReason,
    my_turn:
      signature?.status === 'sent' &&
      signature.signers.some(
        (signer) => signer.userId === viewer.principal.userId && signer.status === 'pending',
      ),
    document_available: signature !== null || registeredPdf(contract) !== null,
    evidence_available: (signature?.evidenceFileId ?? null) !== null,
    version: contract.version,
  };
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
    email:
      source.seesFile || source.row.userId === viewer.principal.userId
        ? source.row.workEmail
        : null,
    contract:
      source.contract === null
        ? null
        : {
            ...contractView(source.contract, source.signature, seesSalary, viewer),
            salary_band_label:
              source.bands.get(source.contract.salaryBand) ?? source.contract.salaryBand,
            pending_before_signing: pendingBeforeSigning(source),
          },
    file: source.file?.entries ?? null,
    file_result: source.file?.result ?? null,
    onboarding: onboardingView(source, source.row.id),
  };
}

@Injectable()
export class EmployeeRecords {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async list(viewer: Viewer): Promise<Employee[]> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const rows = await tx.hrEmployee.findMany({
        where: scope(viewer),
        orderBy: [{ hireDate: 'desc' }, { id: 'asc' }],
      });
      return views(tx, rows);
    });
  }

  async detail(viewer: Viewer, id: string): Promise<EmployeeDetail> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const source = await detailSource(tx, viewer, id);
      return employeeDetailResponseSchema.parse(detailPayload(viewer, source));
    });
  }

  async contractLink(viewer: Viewer, meta: RequestMeta, id: string): Promise<DownloadLinkResponse> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const { contract, envelopeId } = await downloadableContract(tx, viewer, id, {
        ownerToo: true,
      });
      const pdf = registeredPdf(contract);
      if (pdf !== null) return this.links.issue(tx, viewer.principal, pdf, meta);
      if (envelopeId === null) throw notFound();
      const signature = await employmentSignatureSnapshot(tx, {
        contractId: contract.id,
        envelopeId,
      });
      if (signature === null) throw notFound();
      return this.links.issue(
        tx,
        viewer.principal,
        signature.signedFileId ?? signature.documentFileId,
        meta,
      );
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
