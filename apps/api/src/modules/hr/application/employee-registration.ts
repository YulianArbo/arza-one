import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  HR_ERROR_CODES,
  type Notice,
  type LinkableAccount as LinkableAccountView,
  type RegisterEmployee,
  type RegisterEmployeeResponse,
} from '@arza/contracts';
import { ZodError } from 'zod';

import { Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { AppError } from '../../../platform/errors/app-error.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate, isActiveCatalogCode } from '../../core/index.js';
import { attachablePdfForSignature } from '../../doc/index.js';
import {
  InvitationUseCase,
  linkableAccount,
  linkableAccounts,
  linkUserToPerson,
} from '../../iam/index.js';
import { registerEmployeeParty } from '../../party/index.js';
import { publishedNotices } from '../../privacy/index.js';
import { SALARY_BANDS } from './employee-records.js';
import { assertAssignablePosition, auditPosition, openFirstPrimary } from './position-records.js';
import { openEmployeeFile } from './employee-file-store.js';
import { createRegisteredContract } from './registration-records.js';

// Ficha del personal que ya trabajaba al llegar la plataforma (B51, E1, decisión 2). No pasa por
// selección ni por la firma electrónica: el contrato vigente queda «registrado», con su PDF si se
// adjunta. La cuenta se vincula a una interna que ya existe o se crea con invitación.

type Inviter = (
  tx: TenantTransaction,
  entry: { email: string; displayName: string; partyId: string; positionId: string },
) => Promise<string>;

interface RegistrationActor {
  readonly principal: Principal;
  readonly tenantId: string;
  readonly userId: string;
  readonly at: Date;
  readonly meta: RequestMeta;
  /** Crea la cuenta invitada en la misma transacción del registro. */
  readonly invite: Inviter;
  /** Reactiva, invitada y sin roles, la cuenta inactiva elegida (reingreso, B51 E2). */
  readonly reactivate: (tx: TenantTransaction, userId: string) => Promise<void>;
}

const FIRST_REASON = 'Registro de la ficha del personal que ya trabajaba';

interface Registered {
  readonly id: string;
  readonly userId: string;
  readonly invited: boolean;
}

function invalid(message: string): AppError {
  return new AppError(HttpStatus.UNPROCESSABLE_ENTITY, HR_ERROR_CODES.recordInvalid, message);
}

function conflict(message: string): AppError {
  return new AppError(HttpStatus.CONFLICT, HR_ERROR_CODES.statusInvalid, message);
}

@Injectable()
export class EmployeeRegistration {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(InvitationUseCase) private readonly invitations: InvitationUseCase,
  ) {}

  /** Texto vigente de la autorización de tratamiento de datos del colaborador. */
  async notices(principal: Principal): Promise<Notice[]> {
    return this.database.withTenant(principal, (tx) =>
      publishedNotices(tx, ['authorization_employee']),
    );
  }

  /** Cuentas internas que todavía no tienen ficha; las inactivas se reactivan al vincularlas. */
  async accounts(principal: Principal): Promise<LinkableAccountView[]> {
    return this.database.withTenant(principal, async (tx) =>
      (await linkableAccounts(tx)).map((account) => ({
        id: account.id,
        name: account.displayName ?? account.email,
        email: account.email,
        account_number: account.accountNumber,
        inactive: account.status === 'inactive',
      })),
    );
  }

  async register(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    input: RegisterEmployee,
  ): Promise<RegisterEmployeeResponse> {
    const actor: RegistrationActor = {
      principal,
      tenantId: principal.tenantId,
      userId: principal.userId,
      at: this.clock.now(),
      meta,
      invite: (tx, entry) => this.invitations.createEmployeeInvitation(tx, principal, meta, entry),
      reactivate: (tx, userId) =>
        this.invitations.reactivateEmployeeAccount(tx, principal, meta, userId),
    };
    const result = await this.database.withTenant(principal, (tx) =>
      registerInTransaction(tx, actor, key, input),
    );
    if (result.invited) {
      await this.invitations.notifyEmployeeInvitation(principal, meta, result.userId);
    }
    return { id: result.id, user_id: result.userId, invited: result.invited };
  }
}

async function registerInTransaction(
  tx: TenantTransaction,
  actor: RegistrationActor,
  key: string,
  input: RegisterEmployee,
): Promise<Registered> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`hr.register:${actor.tenantId}:${input.person.id_type}:${input.person.id_number}`}, 0))`;
  const replay = await replayed(tx, actor, key);
  if (replay !== null) return replay;
  await assertInputs(tx, actor, input);
  const party = await personParty(tx, actor, input);
  await assertNoOpenRecord(tx, party.partyId);
  return createRecords(tx, actor, key, input, party.partyId);
}

/** El mismo registro repetido con la misma clave devuelve lo ya creado. */
async function replayed(
  tx: TenantTransaction,
  actor: RegistrationActor,
  key: string,
): Promise<Registered | null> {
  const existing = await tx.hrEmployee.findUnique({
    where: { tenantId_requestKey: { tenantId: actor.tenantId, requestKey: key } },
  });
  if (existing === null) return null;
  if (existing.origin !== 'existing' || existing.createdBy !== actor.userId) {
    throw idempotencyKeyReused();
  }
  if (existing.userId === null) throw idempotencyKeyReused();
  return { id: existing.id, userId: existing.userId, invited: false };
}

async function assertInputs(
  tx: TenantTransaction,
  actor: RegistrationActor,
  input: RegisterEmployee,
): Promise<void> {
  if (input.hire_date > bogotaToday(actor.at)) {
    throw invalid('La fecha de ingreso no puede ser posterior a hoy.');
  }
  await assertAssignablePosition(tx, input.position_id);
  if (!new Prisma.Decimal(input.salary).gt(0)) throw invalid('Escriba el salario mensual.');
  if (!(await isActiveCatalogCode(tx, SALARY_BANDS, input.salary_band))) {
    throw invalid('Elija una banda de la lista «Bandas salariales».');
  }
  if (
    input.contract_file_id !== null &&
    (await attachablePdfForSignature(tx, actor, input.contract_file_id)) === null
  ) {
    throw invalid('Adjunte el contrato en PDF, cargado por usted y revisado por el antivirus.');
  }
}

async function personParty(
  tx: TenantTransaction,
  actor: RegistrationActor,
  input: RegisterEmployee,
) {
  return registerEmployeeParty(
    tx,
    { principal: actor.principal, meta: actor.meta, at: actor.at },
    input.person,
    input.consent,
  ).catch((error: unknown) => {
    if (error instanceof ZodError)
      throw invalid('Revise los datos de identificación de la persona.');
    throw error;
  });
}

async function assertNoOpenRecord(tx: TenantTransaction, partyId: string): Promise<void> {
  const open = await tx.hrEmployee.count({
    where: { partyId, status: { in: ['pending', 'active'] }, deletedAt: null },
  });
  if (open > 0) throw conflict('La persona ya tiene una ficha de colaborador vigente o en curso.');
}

async function createRecords(
  tx: TenantTransaction,
  actor: RegistrationActor,
  key: string,
  input: RegisterEmployee,
  partyId: string,
): Promise<Registered> {
  const employee = await tx.hrEmployee.create({
    data: {
      tenantId: actor.tenantId,
      partyId,
      positionId: input.position_id,
      hireDate: fromCalendarDate(input.hire_date),
      contractType: input.contract_type,
      workMode: input.work_mode,
      workEmail: workEmailOf(input),
      origin: 'existing',
      requestKey: key,
    },
  });
  await createRegisteredContract(tx, actor, employee.id, input, key);
  const account = await accountFor(tx, actor, input, partyId);
  await activateRegistered(tx, actor, employee.id, account);
  await openEmployeeFile(tx, actor, {
    employeeId: employee.id,
    contractFileId: input.contract_file_id,
  });
  const first = { id: employee.id, userId: account.userId, positionId: input.position_id };
  await openFirstPrimary(tx, actor, { ...first, hireDate: input.hire_date }, FIRST_REASON);
  return { id: employee.id, userId: account.userId, invited: account.invited };
}

/** La ficha queda activa con su cuenta; la auditoría no lleva salario ni datos personales. */
async function activateRegistered(
  tx: TenantTransaction,
  actor: RegistrationActor,
  employeeId: string,
  account: { readonly userId: string; readonly invited: boolean; readonly email: string | null },
): Promise<void> {
  const { count } = await tx.hrEmployee.updateMany({
    where: { id: employeeId, status: 'pending' },
    data: {
      status: 'active',
      userId: account.userId,
      activatedAt: actor.at,
      activatedBy: actor.userId,
      ...(account.email === null ? {} : { workEmail: account.email }),
    },
  });
  if (count !== 1) throw conflict('La ficha cambió mientras se registraba.');
  await auditPosition(tx, actor, 'hr.employee.register', employeeId, {
    origin: 'existing',
    status: 'active',
    user_id: account.userId,
    account: account.invited ? 'invited' : 'linked',
  });
}

function workEmailOf(input: RegisterEmployee): string {
  return input.account.mode === 'invite' ? input.account.work_email : input.person.email;
}

/** Cuenta de la ficha: la interna que se eligió o una nueva por invitación. */
async function accountFor(
  tx: TenantTransaction,
  actor: RegistrationActor,
  input: RegisterEmployee,
  partyId: string,
): Promise<{ userId: string; invited: boolean; email: string | null }> {
  if (input.account.mode === 'invite') {
    const userId = await actor.invite(tx, {
      email: input.account.work_email,
      displayName: `${input.person.first_name} ${input.person.last_name}`.trim(),
      partyId,
      positionId: input.position_id,
    });
    return { userId, invited: true, email: null };
  }
  const account = await linkableAccount(tx, input.account.user_id);
  if (account === null) {
    throw conflict('La cuenta debe ser interna y no tener ficha de colaborador activa.');
  }
  if (account.partyId !== null && account.partyId !== partyId) {
    throw conflict('La cuenta pertenece a otra persona.');
  }
  const reactivated = account.status === 'inactive';
  if (reactivated) await actor.reactivate(tx, account.id);
  await linkUserToPerson(tx, {
    tenantId: actor.tenantId,
    userId: account.id,
    partyId,
    at: actor.at,
  });
  return { userId: account.id, invited: reactivated, email: account.email };
}
