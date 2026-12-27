import {
  clauseOrdinal,
  contractFormFields,
  DATA_ROLES,
  type ContractFormField,
  type ContractRenewal,
} from '@arza/contracts';
import { pesos, printedDate, signedOnTexts } from '@arza/templates';

// Lo que se escribe en cada espacio del Word oficial de un contrato (B52, etapa 4). Sale de los
// valores guardados con el contrato, de su ficha y de sus cláusulas, tal como los aprobó la
// Dirección.

export type StoredTexts = Readonly<Record<string, string>>;

interface OfficialClause {
  readonly clauseKey: string | null;
  readonly title: string;
  readonly body: string;
}

export interface OfficialContract {
  readonly templateCode: string;
  readonly title: string;
  readonly renewal: ContractRenewal;
  readonly signedOn: string;
  readonly values: StoredTexts;
  readonly clauses: readonly OfficialClause[];
}

const RENEWAL_TEXTS: Readonly<Record<ContractRenewal, string>> = {
  automatic: 'Automática por períodos iguales',
  by_agreement: 'Sujeta a acuerdo expreso de las partes',
  none: 'Sin renovación',
};

/** Las cláusulas del formato oficial llevan su código y su número: ct-com-001-01. */
export function officialClausePrefix(templateCode: string): string {
  return `${templateCode.toLowerCase()}-`;
}

function printed(field: ContractFormField, value: string): string {
  if (value === '') return 'No aplica';
  if (field.kind === 'money') return pesos(value);
  if (field.kind === 'date') return printedDate(value);
  return value;
}

function particularsTexts(code: string, values: StoredTexts): StoredTexts {
  return Object.fromEntries(
    contractFormFields(code).map((field) => [field.key, printed(field, values[field.key] ?? '')]),
  );
}

function party(prefix: string, values: readonly (string | undefined)[]): StoredTexts {
  const keys = ['nombre', 'documento', 'representante', 'representante_documento', 'oficial'];
  return Object.fromEntries(keys.map((key, index) => [`${prefix}_${key}`, values[index] ?? '']));
}

/** En la transmisión de datos, cuál de las dos partes es el responsable y cuál el encargado. */
function dataRoles(values: StoredTexts): StoredTexts {
  const role = values['papel_empresa'];
  if (role === undefined) return {};
  const company = [
    values['empresa_razon_social'],
    values['empresa_nit'],
    values['empresa_representante'],
    values['empresa_representante_documento'],
    values['oficial_empresa'],
  ];
  const other = [
    values['cliente_nombre'],
    values['cliente_documento'],
    values['cliente_representante'],
    values['cliente_representante_documento'],
    values['oficial_contraparte'],
  ];
  const controls = role === DATA_ROLES.controller;
  return {
    papel_empresa: controls ? 'RESPONSABLE' : 'ENCARGADO',
    ...party('responsable', controls ? company : other),
    ...party('encargado', controls ? other : company),
  };
}

/** Cada cláusula oficial en su lugar del Word y, después de la última, las que se agregaron. */
function clauseTexts(code: string, clauses: readonly OfficialClause[]) {
  const prefix = officialClausePrefix(code);
  const official = clauses.filter(({ clauseKey }) => clauseKey?.startsWith(prefix) === true);
  const added = clauses.filter((clause) => !official.includes(clause));
  return {
    ...Object.fromEntries(
      official.flatMap(({ clauseKey, title, body }) => {
        const number = clauseKey?.slice(prefix.length) ?? '';
        return [
          [`t${number}`, title],
          [`c${number}`, body],
        ];
      }),
    ),
    adicionales: added.map(({ title, body }, index) => ({
      ordinal: clauseOrdinal(official.length + index + 1),
      titulo: title.toLocaleUpperCase('es-CO'),
      texto: body,
    })),
  };
}

/** Todas las variables del Word oficial del contrato. */
export function officialContext(contract: OfficialContract): Readonly<Record<string, unknown>> {
  const { templateCode: code, values } = contract;
  return {
    ...values,
    ...particularsTexts(code, values),
    ...dataRoles(values),
    titulo: contract.title,
    renovacion: RENEWAL_TEXTS[contract.renewal],
    fecha_firma: printedDate(contract.signedOn),
    ...signedOnTexts(contract.signedOn),
    ...clauseTexts(code, contract.clauses),
  };
}
