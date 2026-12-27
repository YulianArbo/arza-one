import { isDocumentQuery } from '@arza/contracts';

// Búsqueda de colaboradores sin lista abierta (B52): el documento completo, o el nombre y al menos
// un apellido. Se comparan palabras completas, sin distinguir mayúsculas ni tildes: con pedazos de
// nombre se podría recorrer la planta.

export interface SearchablePerson {
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly idNumber: string | null;
}

function words(text: string | null): string[] {
  const plain = (text ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
  return plain.split(/[^\p{L}\p{N}]+/u).filter((word) => word !== '');
}

function documentKey(text: string): string {
  return text.replace(/[^A-Za-z0-9]/gu, '').toUpperCase();
}

export function matchesEmployee(person: SearchablePerson, query: string): boolean {
  if (isDocumentQuery(query)) {
    return person.idNumber !== null && documentKey(person.idNumber) === documentKey(query);
  }
  const first = new Set(words(person.firstName));
  const last = new Set(words(person.lastName));
  const wanted = words(query);
  return (
    wanted.every((word) => first.has(word) || last.has(word)) &&
    wanted.some((word) => first.has(word)) &&
    wanted.some((word) => last.has(word))
  );
}
