import type { ReferenceList, ReferenceListResponse } from '@arza/contracts';

import { PLACE_NAMES } from './location-data.js';
import institutionFile from './reference-lists/institutions.json' with { type: 'json' };
import occupationFile from './reference-lists/occupations.json' with { type: 'json' };
import programFile from './reference-lists/programs.json' with { type: 'json' };

// En los archivos los nombres van separados por «|». Los datos del Ministerio de Educación tienen
// licencia CC BY-SA 4.0: cada archivo dice de dónde sale y su licencia.

interface ReferenceData {
  readonly sources: ReferenceListResponse['sources'];
  readonly names: readonly string[];
}

/** Títulos y cursos corrientes que las listas del Ministerio no traen. */
const COMMON_TITLES = [
  'BACHILLER ACADÉMICO',
  'BACHILLER TÉCNICO',
  'BACHILLER COMERCIAL',
  'BACHILLER INDUSTRIAL',
  'BACHILLER PEDAGÓGICO',
  'BACHILLER AGROPECUARIO',
  'CURSO DE 50 HORAS EN SG-SST',
  'CURSO DE 20 HORAS EN SG-SST',
  'CURSO DE TRABAJO EN ALTURAS',
  'CURSO DE PRIMEROS AUXILIOS',
  'CURSO DE MANIPULACIÓN DE ALIMENTOS',
  'CURSO DE EXCEL',
  'CURSO DE AUDITOR INTERNO',
] as const;

const split = (lines: readonly string[]): string[] => lines.flatMap((line) => line.split('|'));

/** Los colegios se llaman igual en muchos municipios: el nombre lleva el lugar. */
function institutionNames(): string[] {
  const local = Object.entries(institutionFile.places).flatMap(([code, names]) =>
    names.split('|').map((name) => `${name} (${PLACE_NAMES.get(code) ?? code})`),
  );
  return [...split(institutionFile.names), ...local];
}

/** «Abogado / Abogada» son dos formas del mismo cargo. */
const occupationNames = (): string[] =>
  split(occupationFile.names).flatMap((name) => name.split(' / '));

export const REFERENCE_DATA: Readonly<Record<ReferenceList, () => ReferenceData>> = {
  institutions: () => ({ sources: institutionFile.sources, names: institutionNames() }),
  programs: () => ({
    sources: programFile.sources,
    names: [...COMMON_TITLES, ...split(programFile.names)],
  }),
  occupations: () => ({ sources: occupationFile.sources, names: occupationNames() }),
};
