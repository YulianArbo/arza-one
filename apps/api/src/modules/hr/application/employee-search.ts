import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  EMPLOYEE_SEARCH_LIMIT,
  PLATFORM_ERROR_CODES,
  type EmployeeSearchResponse,
  type SearchEmployees,
} from '@arza/contracts';
import type { Redis } from 'ioredis';

import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { AppError } from '../../../platform/errors/app-error.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { VALKEY } from '../../../platform/valkey/valkey.module.js';
import { positionsById, sitesById } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import { matchesEmployee } from '../domain/employee-search.js';
import { reserveSearch, SEARCHES_PER_MINUTE } from '../infrastructure/search-quota.js';
import { auditHr, type HrViewer } from './hr-support.js';

// Búsqueda de colaboradores (B52, decisión del propietario del 22/12/2026): no hay lista abierta.
// Entrega lo mínimo para reconocer a la persona: nombre, cargo, sede y los últimos cuatro dígitos
// del documento, que vive en Terceros.

function tooManySearches(): AppError {
  return new AppError(
    HttpStatus.TOO_MANY_REQUESTS,
    PLATFORM_ERROR_CODES.rateLimited,
    `Hizo más de ${String(SEARCHES_PER_MINUTE)} búsquedas en un minuto. Espere un momento e intente de nuevo.`,
  );
}

async function search(
  tx: TenantTransaction,
  { query, active_only: activeOnly }: SearchEmployees,
): Promise<EmployeeSearchResponse> {
  // shortcut: compara en memoria toda la planta; con miles de colaboradores, buscar en Terceros.
  const rows = await tx.hrEmployee.findMany({
    where: { deletedAt: null, status: activeOnly ? 'active' : { not: 'cancelled' } },
    select: { id: true, partyId: true, positionId: true, siteId: true },
    orderBy: [{ hireDate: 'desc' }, { id: 'asc' }],
  });
  const people = await candidateParties(
    tx,
    rows.map(({ partyId }) => partyId),
  );
  const found = rows
    .flatMap((row) => {
      const person = people.get(row.partyId);
      return person !== undefined && matchesEmployee(person, query) ? [{ row, person }] : [];
    })
    .slice(0, EMPLOYEE_SEARCH_LIMIT);
  const positions = await positionsById(
    tx,
    found.map(({ row }) => row.positionId),
  );
  const sites = await sitesById(
    tx,
    found.flatMap(({ row }) => row.siteId ?? []),
  );
  const data = found.map(({ row, person }) => ({
    id: row.id,
    name: `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim(),
    position: positions.get(row.positionId)?.name ?? 'Cargo no disponible',
    site: row.siteId === null ? null : (sites.get(row.siteId)?.name ?? null),
    document_last4: person.idNumber?.slice(-4) ?? null,
  }));
  return { data };
}

@Injectable()
export class EmployeeSearch {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(VALKEY) private readonly valkey: Redis,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Queda en la auditoría cuántas personas encontró, nunca lo que se escribió. */
  async find(
    viewer: HrViewer,
    meta: RequestMeta,
    input: SearchEmployees,
  ): Promise<EmployeeSearchResponse> {
    if (!hasUnconditionalPermission(viewer.ability, 'hr.employee.read')) throw permissionDenied();
    if (!(await reserveSearch(this.valkey, viewer.principal))) throw tooManySearches();
    const actor = { ...viewer.principal, at: this.clock.now(), meta };
    return this.database.withTenant(viewer.principal, async (tx) => {
      const found = await search(tx, input);
      await auditHr(tx, actor, {
        action: 'hr.employee.search',
        entityType: 'hr_employee',
        entityId: null,
        changes: { results: found.data.length },
      });
      return found;
    });
  }
}
