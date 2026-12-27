import type { MunicipalityListResponse, NeighborhoodListResponse } from '@arza/contracts';

import municipalityFile from './locations/municipalities.json' with { type: 'json' };
import neighborhoodFile from './locations/neighborhoods.json' with { type: 'json' };

/** Los 33 departamentos y sus municipios; en el archivo van como «08001 Barranquilla». */
export const MUNICIPALITIES: MunicipalityListResponse = {
  ...municipalityFile,
  departments: municipalityFile.departments.map((department) => ({
    ...department,
    municipalities: department.municipalities.map((line) => ({
      code: line.slice(0, 5),
      name: line.slice(6),
    })),
  })),
};

/** Nombre completo por código: «Barranquilla, Atlántico». Bogotá no repite departamento. */
export const PLACE_NAMES: ReadonlyMap<string, string> = new Map(
  MUNICIPALITIES.departments.flatMap((department) =>
    department.municipalities.map(({ code, name }) => [
      code,
      department.municipalities.length === 1 ? name : `${name}, ${department.name}`,
    ]),
  ),
);

/** Barrios del municipio por localidad o comuna, o null si no publica su lista. */
export function neighborhoodsOf(code: string): NeighborhoodListResponse['data'] {
  const found = neighborhoodFile.find((entry) => entry.municipality === code);
  if (found === undefined) return null;
  const { source, source_date, division, zones } = found;
  return {
    source,
    source_date,
    division,
    zones: zones.map((zone) => ({
      name: zone.name,
      neighborhoods: zone.neighborhoods.split('|'),
    })),
  };
}
