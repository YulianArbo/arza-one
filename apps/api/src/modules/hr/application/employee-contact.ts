import { Inject, Injectable } from '@nestjs/common';
import {
  employeeContactSchema,
  type EmployeeContact,
  type MyEmployeeContact,
} from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { auditHr, requireOwnEmployee } from './hr-support.js';

interface ContactOwner {
  readonly id: string;
  readonly tenantId: string;
  readonly personalContact: string | null;
}

function cipherContext(owner: Pick<ContactOwner, 'id' | 'tenantId'>): string {
  return `hr.employee.contact:${owner.tenantId}:${owner.id}`;
}

export function readEmployeeContact(cipher: FieldCipher, owner: ContactOwner): EmployeeContact {
  if (owner.personalContact === null) {
    return {
      personal_email: null,
      personal_phone: null,
      address: null,
      municipality_code: null,
      zone: null,
      neighborhood: null,
      rural_area: null,
      emergency_contact: null,
      relatives: [],
    };
  }
  return employeeContactSchema.parse(
    JSON.parse(cipher.decrypt(owner.personalContact, cipherContext(owner))),
  );
}

export function encryptEmployeeContact(
  cipher: FieldCipher,
  owner: Pick<ContactOwner, 'id' | 'tenantId'>,
  contact: EmployeeContact,
): string {
  return cipher.encrypt(JSON.stringify(contact), cipherContext(owner));
}

@Injectable()
export class EmployeeContacts {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async mine(principal: Principal): Promise<MyEmployeeContact> {
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      return { version: employee.version, contact: readEmployeeContact(this.cipher, employee) };
    });
  }

  async save(
    principal: Principal,
    meta: RequestMeta,
    version: number,
    input: EmployeeContact,
  ): Promise<void> {
    const actor = {
      tenantId: principal.tenantId,
      userId: principal.userId,
      meta,
      at: this.clock.now(),
    };
    await this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      const { count } = await tx.hrEmployee.updateMany({
        where: {
          id: employee.id,
          userId: principal.userId,
          status: 'active',
          deletedAt: null,
          version,
        },
        data: {
          personalContact: encryptEmployeeContact(this.cipher, employee, input),
        },
      });
      if (count === 0) throw versionConflict();
      await auditHr(tx, actor, {
        action: 'hr.employee.contact.update',
        entityType: 'hr_employee',
        entityId: employee.id,
        changes: { personal_contact_updated: true },
      });
    });
  }
}
