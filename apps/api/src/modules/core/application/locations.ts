import type { MunicipalityListResponse, NeighborhoodListResponse } from '@arza/contracts';

import { MUNICIPALITIES, PLACE_NAMES, neighborhoodsOf } from '../infrastructure/location-data.js';
import { recordNotFound } from './core-messages.js';

// Banco de ubicaciones. No es dato de ninguna empresa: viaja con la plataforma y se actualiza con
// una versión nueva, así que no lleva tabla ni empresa.

export function municipalityList(): MunicipalityListResponse {
  return MUNICIPALITIES;
}

export function neighborhoodList(code: string): NeighborhoodListResponse {
  if (!PLACE_NAMES.has(code)) throw recordNotFound('El municipio');
  return { data: neighborhoodsOf(code) };
}

/** «Barranquilla, Atlántico», o undefined si el código no existe. */
export function placeName(code: string): string | undefined {
  return PLACE_NAMES.get(code);
}
