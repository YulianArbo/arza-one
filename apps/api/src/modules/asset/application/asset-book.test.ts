import { expect, it } from 'vitest';
import type { Asset } from '@arza/contracts';

import { assetBook } from './asset-book.js';

const ID = '0195f3a2-7c41-7b9e-9d2a-3f4e5a6b7c8d';

function asset(overrides: Partial<Asset> = {}): Asset {
  return {
    id: ID,
    code: 'ACT-2026-0001',
    name: 'Portátil de desarrollo',
    category: 'computer',
    other_detail: null,
    serial: 'SN-001',
    purchase_date: '2026-01-15',
    cost: '3600000.00',
    useful_life_months: 36,
    status: 'available',
    location: 'Sede principal',
    assignment: null,
    retired_on: null,
    retire_reason: null,
    retire_note: null,
    accumulated_depreciation: '900000.00',
    book_value: '2700000.00',
    version: 1,
    ...overrides,
  };
}

it('lleva una celda por columna, con valores y fechas sin convertir', () => {
  const { columns, rows } = assetBook([asset()]);
  expect(rows[0]).toHaveLength(columns.length);
  expect(rows[0]).toEqual([
    'ACT-2026-0001',
    'Portátil de desarrollo',
    'Equipo de cómputo',
    'SN-001',
    '2026-01-15',
    '3600000.00',
    '36',
    '900000.00',
    '2700000.00',
    'Disponible',
    'Sede principal',
    null,
    null,
    null,
    null,
  ]);
});

it('muestra responsable y comodato solo cuando la asignación está vigente', () => {
  const assignment = {
    id: ID,
    holder: { id: ID, name: 'Ana Gómez' },
    status: 'active' as const,
    assigned_on: '2026-11-01',
    sign_by: '2026-11-16',
    record_code: 'CT-ADM-001-2026-0001',
    envelope_code: 'FE-2026-0001',
    contract_document_id: ID,
    returned_on: null,
    return_note: null,
    closed_reason: null,
    version: 2,
  };
  const { rows } = assetBook([
    asset({ status: 'assigned', assignment }),
    asset({ status: 'reserved', assignment: { ...assignment, status: 'in_signature' } }),
  ]);
  expect(rows[0]?.slice(9, 14)).toEqual([
    'Asignado',
    'Sede principal',
    'Ana Gómez',
    '2026-11-01',
    'CT-ADM-001-2026-0001',
  ]);
  expect(rows[1]?.slice(9, 14)).toEqual(['Pendiente de firma', 'Sede principal', null, null, null]);
});

it('usa el detalle escrito cuando la categoría es otra', () => {
  expect(assetBook([asset({ other_detail: 'Dron' })]).rows[0]?.[2]).toBe('Dron');
});
