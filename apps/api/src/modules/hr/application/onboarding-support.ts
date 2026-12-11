import { onboardingSupportRequired } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { isAttachableFile } from '../../doc/index.js';
import { hrInvalid } from './hr-support.js';

// Soporte de una tarea de inducción (B51, E7.2, decisión 61): obligatorio en la inducción
// institucional y en la de SST, opcional en las demás. Debe ser un archivo que subió quien completa
// la tarea y que el antivirus ya dejó disponible.

export async function assertTaskSupport(
  tx: TenantTransaction,
  principal: Principal,
  task: { readonly kind: string; readonly supportFileId: string | null },
): Promise<void> {
  if (task.supportFileId === null) {
    if (!onboardingSupportRequired(task.kind)) return;
    throw hrInvalid('Adjunte el soporte de la inducción para completarla.');
  }
  if (await isAttachableFile(tx, principal, task.supportFileId)) return;
  throw hrInvalid('El soporte adjunto no está disponible.');
}
