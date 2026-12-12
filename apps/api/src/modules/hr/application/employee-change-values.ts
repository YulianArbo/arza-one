import { changeValueSchema, type ChangeValue, type RequestedValue } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { isActiveCatalogCode } from '../../core/index.js';
import { hrInvalid } from './hr-support.js';

// Valor pedido en un cambio de dato protegido (B51, E5.2). Se guarda cifrado y completo hasta que
// Talento Humano decide (decisión 41); de la cuenta bancaria solo se muestran los cuatro últimos
// dígitos (decisión 42): el número completo se consulta en Terceros.

export function parseStoredValue(plain: string): ChangeValue {
  return changeValueSchema.parse(JSON.parse(plain));
}

/** Lo que ven el colaborador y Talento Humano mientras la solicitud está abierta. */
export function visibleValue(value: ChangeValue): RequestedValue {
  if (value.field !== 'bank_account') return value;
  return {
    field: value.field,
    bank: value.bank,
    account_type: value.account_type,
    last4: value.account_number.slice(-4),
  };
}

/** El tipo de documento o el banco pedido sigue activo en su catálogo. */
export async function assertCatalogValue(tx: TenantTransaction, value: ChangeValue): Promise<void> {
  if (value.field === 'identification') {
    if (await isActiveCatalogCode(tx, 'identification_types', value.id_type)) return;
    throw hrInvalid('Escoja un tipo de documento de la lista.');
  }
  if (value.field === 'bank_account') {
    if (await isActiveCatalogCode(tx, 'banks', value.bank)) return;
    throw hrInvalid('Escoja un banco de la lista.');
  }
}
