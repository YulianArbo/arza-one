import { sstEmployeeIdsOfParty } from '../../hr/index.js';
import { outcomeFor, shownDate, type PersonalDataSource } from '../../privacy/index.js';

// Lo que las pausas activas guardan de un titular, para Privacidad (B42, B53). El registro se
// conserva como evidencia del SG-SST. Lo que prefiere evitar se suprime y no sale en la entrega: la
// persona lo consulta en su propia pantalla.

const RETENTION =
  'Registro del SG-SST: se conserva por el término del Decreto 1072 de 2015, artículo 2.2.4.6.13.';

export const SST_PERSONAL_DATA: PersonalDataSource = {
  key: 'sst',
  title: 'Seguridad y salud en el trabajo',
  async collect(tx, holder) {
    const employeeId = { in: await sstEmployeeIdsOfParty(tx, holder.partyId) };
    const found = await tx.sstBreak.aggregate({
      where: { employeeId, status: { in: ['done', 'voided'] } },
      _count: true,
      _min: { onDate: true },
      _max: { onDate: true },
    });
    const adjustments = await tx.sstBreakAdjustment.count({
      where: { employeeId, deletedAt: null },
    });
    if (found._count === 0 && adjustments === 0) return [];
    return [
      {
        title: 'Pausas activas',
        fields: [
          { label: 'Pausas registradas', value: String(found._count) },
          { label: 'Primera', value: shownDate(found._min.onDate) },
          { label: 'Última', value: shownDate(found._max.onDate) },
          { label: 'Pidió un ajuste de rutina', value: adjustments === 0 ? 'No' : 'Sí' },
        ],
      },
    ];
  },
  async erase(tx, holder, actor) {
    const employeeId = { in: await sstEmployeeIdsOfParty(tx, holder.partyId) };
    const adjustments = await tx.sstBreakAdjustment.updateMany({
      where: { employeeId, deletedAt: null },
      data: { avoidEncrypted: null, deletedAt: actor.at },
    });
    const breaks = await tx.sstBreak.count({ where: { employeeId } });
    if (breaks > 0) return outcomeFor(breaks + adjustments.count, 'blocked', RETENTION);
    return outcomeFor(adjustments.count, 'erased');
  },
};
