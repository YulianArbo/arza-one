import type { ReferenceList, ReferenceListResponse } from '@arza/contracts';

import { REFERENCE_DATA } from '../infrastructure/reference-list-data.js';

// Búsqueda en las listas oficiales. Como el banco de ubicaciones, no son datos de ninguna empresa:
// viajan con la plataforma y se actualizan con una versión nueva.

const MATCHES = 50;

/** Lo que cabe en el campo que usa cada lista. */
const MAX_LENGTH = { institutions: 200, programs: 200, occupations: 160 } as const;

interface Entry {
  readonly name: string;
  readonly plain: string;
}

interface Index {
  readonly sources: ReferenceListResponse['sources'];
  readonly entries: readonly Entry[];
}

const plainText = (text: string): string =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();

const indexes = new Map<ReferenceList, Index>();

/** Se arma con la primera búsqueda y se conserva. */
function indexOf(list: ReferenceList): Index {
  const known = indexes.get(list);
  if (known !== undefined) return known;
  const { sources, names } = REFERENCE_DATA[list]();
  const fitting = [...new Set(names)].filter((name) => name.length <= MAX_LENGTH[list]);
  const index = { sources, entries: fitting.map((name) => ({ name, plain: plainText(name) })) };
  indexes.set(list, index);
  return index;
}

/** Los nombres con todas las palabras; primero los que empiezan como se escribió. */
export function searchReferenceList(list: ReferenceList, query: string): ReferenceListResponse {
  const { sources, entries } = indexOf(list);
  const text = plainText(query);
  const words = text.split(/\s+/u);
  const found = entries.filter(({ plain }) => words.every((word) => plain.includes(word)));
  const first = found.filter(({ plain }) => plain.startsWith(text));
  const rest = found.filter(({ plain }) => !plain.startsWith(text));
  return { sources, data: [...first, ...rest].slice(0, MATCHES).map(({ name }) => name) };
}
