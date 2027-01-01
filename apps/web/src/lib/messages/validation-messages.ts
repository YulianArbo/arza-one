import type { z } from 'zod';

// Mensajes de los formularios cuando el contrato no trae uno propio. El validador responde en
// inglés por defecto y su traducción al español es muy técnica («se esperaba que texto tuviera
// >=1 caracteres»). Un mensaje escrito en el contrato siempre tiene prioridad sobre estos.

type RawIssue = Parameters<z.core.$ZodErrorMap>[0];
type IssueOf<Code extends RawIssue['code']> = Extract<RawIssue, { code: Code }>;

const REQUIRED = 'Este dato es obligatorio.';
const REVIEW = 'Revise este dato.';
const CHOOSE = 'Seleccione una opción.';

const TYPE_MESSAGES: Readonly<Record<string, string>> = {
  number: 'Escriba un número.',
  int: 'Escriba un número entero.',
  safeint: 'Escriba un número entero.',
};

const FORMAT_MESSAGES: Readonly<Record<string, string>> = {
  date: 'Escriba una fecha válida.',
  datetime: 'Escriba una fecha y una hora válidas.',
  time: 'Escriba una hora válida.',
  email: 'Escriba un correo válido, por ejemplo nombre@empresa.com.',
  url: 'Escriba el enlace completo, por ejemplo https://empresa.com.',
  uuid: CHOOSE,
  regex: 'Revise el formato de este dato.',
};

function isMissing(input: unknown): boolean {
  if (typeof input === 'string') return input.trim() === '';
  return input === undefined || input === null || Number.isNaN(input);
}

function tooSmall(issue: IssueOf<'too_small'>): string {
  const minimum = String(issue.minimum);
  if (issue.origin === 'string') return `Escriba al menos ${minimum} caracteres.`;
  if (issue.origin === 'array' || issue.origin === 'set') {
    return minimum === '1' ? 'Agregue al menos uno.' : `Agregue al menos ${minimum}.`;
  }
  if (issue.origin === 'number' || issue.origin === 'int') {
    return `Escriba un número mayor ${issue.inclusive === false ? 'que' : 'o igual que'} ${minimum}.`;
  }
  return REVIEW;
}

function tooBig(issue: IssueOf<'too_big'>): string {
  const maximum = String(issue.maximum);
  if (issue.origin === 'string') return `Escriba máximo ${maximum} caracteres.`;
  if (issue.origin === 'array' || issue.origin === 'set') return `Agregue máximo ${maximum}.`;
  if (issue.origin === 'number' || issue.origin === 'int') {
    return `Escriba un número menor ${issue.inclusive === false ? 'que' : 'o igual que'} ${maximum}.`;
  }
  return REVIEW;
}

/** Mensaje en español y sin términos técnicos para un dato que no cumple el contrato. */
export function validationMessage(issue: RawIssue): string {
  if (issue.code === 'invalid_value') return issue.values.length > 1 ? CHOOSE : REVIEW;
  if (isMissing(issue.input)) return REQUIRED;
  switch (issue.code) {
    case 'invalid_type':
      return TYPE_MESSAGES[issue.expected] ?? REVIEW;
    case 'invalid_format':
      return FORMAT_MESSAGES[issue.format] ?? REVIEW;
    case 'too_small':
      return tooSmall(issue);
    case 'too_big':
      return tooBig(issue);
    default:
      return REVIEW;
  }
}
