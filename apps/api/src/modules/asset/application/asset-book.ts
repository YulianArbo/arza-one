import { ASSET_CATEGORIES, ASSET_STATUS, type Asset } from '@arza/contracts';

import type { ReportCell, ReportTable } from '../../core/index.js';

// Libro auxiliar de activos fijos, RE-ADM-003 (B34; en Excel desde el B52). La depreciación es
// informativa, en línea recta.

function cells(asset: Asset): ReportCell[] {
  const active = asset.assignment?.status === 'active' ? asset.assignment : null;
  return [
    asset.code,
    asset.name,
    asset.other_detail ?? ASSET_CATEGORIES[asset.category],
    asset.serial,
    asset.purchase_date,
    asset.cost,
    String(asset.useful_life_months),
    asset.accumulated_depreciation,
    asset.book_value,
    ASSET_STATUS[asset.status],
    asset.location,
    active?.holder.name ?? null,
    active?.assigned_on ?? null,
    active?.record_code ?? null,
    asset.retired_on,
  ];
}

export function assetBook(assets: readonly Asset[]): ReportTable {
  return {
    columns: [
      { header: 'Código' },
      { header: 'Nombre' },
      { header: 'Categoría' },
      { header: 'Serie' },
      { header: 'Fecha de compra', kind: 'date' },
      { header: 'Costo', kind: 'money' },
      { header: 'Vida útil (meses)', kind: 'number' },
      { header: 'Depreciación acumulada', kind: 'money' },
      { header: 'Valor en libros', kind: 'money' },
      { header: 'Estado' },
      { header: 'Ubicación' },
      { header: 'Responsable' },
      { header: 'Entregado', kind: 'date' },
      { header: 'Acta de comodato' },
      { header: 'Fecha de baja', kind: 'date' },
    ],
    rows: assets.map(cells),
  };
}
