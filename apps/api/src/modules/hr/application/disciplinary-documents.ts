import {
  DISCIPLINARY_DECISIONS,
  FAULT_SANCTIONS,
  disciplinaryDecisionSchema,
  faultSanctionSchema,
} from '@arza/contracts';
import {
  citationBody,
  decisionBody,
  institutionalFooter,
  institutionalHeader,
  printedDate,
  printPage,
  type DisciplinaryParty,
} from '@arza/templates';

import type { HrDisciplinaryCase } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { companyIdentity, laborRulesOn, positionsById, toCalendarDate } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import { caseEvidence, caseFaults, reveal } from './disciplinary-views.js';
import { userRefs } from './hr-support.js';

// La citación (FT-GTH-001) y la decisión motivada en HTML, listas para que Gotenberg las convierta
// a PDF con el marco institucional (B51, E6.1, decisión 56). Se arman en el worker apenas Talento
// humano cita o decide, con los datos que el caso tiene en ese momento.

/** Lo que Gotenberg necesita para convertir una página HTML. */
export interface DisciplinaryHtml {
  readonly index: string;
  readonly header: string;
  readonly footer: string;
  readonly landscape: boolean;
}

const CITATION_FORMAT = {
  code: 'FT-GTH-001',
  name: 'CITACIÓN A DESCARGOS',
  version: '02',
  date: '—',
};
const DECISION_FORMAT = {
  code: 'FT-GTH-001',
  name: 'DECISIÓN DEL PROCESO DISCIPLINARIO',
  version: '02',
  date: '—',
};

export function shownDate(value: Date | null): string {
  return value === null ? '—' : printedDate(toCalendarDate(value));
}

export async function partyOf(
  tx: TenantTransaction,
  employeeId: string,
): Promise<DisciplinaryParty> {
  const employee = await tx.hrEmployee.findFirstOrThrow({
    where: { id: employeeId },
    select: { partyId: true, positionId: true },
  });
  const [people, positions] = await Promise.all([
    candidateParties(tx, [employee.partyId]),
    positionsById(tx, [employee.positionId]),
  ]);
  const person = people.get(employee.partyId);
  return {
    name: [person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'Colaborador',
    document: [person?.idType, person?.idNumber].filter(Boolean).join(' ') || 'Sin documento',
    position: positions.get(employee.positionId)?.name ?? 'Sin cargo',
  };
}

async function signerOf(tx: TenantTransaction, row: HrDisciplinaryCase): Promise<string> {
  const refs = await userRefs(tx, [row.updatedBy]);
  return row.updatedBy === null
    ? 'Talento humano'
    : (refs.get(row.updatedBy)?.name ?? 'Talento humano');
}

/** La página con el marco institucional; `code` es el del caso o el del memorando. */
export async function page(
  tx: TenantTransaction,
  row: { readonly code: string },
  format: typeof CITATION_FORMAT,
  body: string,
): Promise<DisciplinaryHtml> {
  const company = await companyIdentity(tx);
  return {
    index: printPage(`${format.name} ${row.code}`, body),
    header: institutionalHeader(format, company),
    footer: institutionalFooter(company, row.code),
    landscape: false,
  };
}

export async function citationHtml(
  tx: TenantTransaction,
  cipher: FieldCipher,
  row: HrDisciplinaryCase,
): Promise<DisciplinaryHtml> {
  const faults = await caseFaults(tx, row.id);
  const evidence = await caseEvidence(tx, row.id);
  const sanctions = new Set(faults.flatMap((fault) => fault.sanctions));
  const body = citationBody({
    company: (await companyIdentity(tx)).legalName,
    code: row.code,
    citedOn: shownDate(row.citedOn),
    employee: await partyOf(tx, row.employeeId),
    facts: reveal(cipher, row, 'facts', row.factsEncrypted) ?? '',
    faults,
    evidence: evidence.filter((item) => item.party === 'company').map((item) => item.file_name),
    sanctions: faultSanctionSchema.options
      .filter((sanction) => sanctions.has(sanction))
      .map((sanction) => FAULT_SANCTIONS[sanction]),
    defenseDays: (await laborRulesOn(tx, toCalendarDate(row.citedOn ?? row.openedOn)))
      .disciplinary_notice_days,
    hearingOn: shownDate(row.hearingOn),
    hearingTime: row.hearingTime ?? '—',
    hearingPlace: row.hearingPlace ?? '—',
    signer: await signerOf(tx, row),
  });
  return page(tx, row, CITATION_FORMAT, body);
}

const HEARING_TEXT = {
  verbal:
    'Rindió descargos verbales en la diligencia del {fecha}, de la que se levantó acta firmada.',
  written: 'Presentó sus descargos por escrito, que se valoran en esta decisión.',
  absent:
    'No presentó descargos ni asistió a la diligencia del {fecha}, y no justificó su ausencia; se dejó constancia firmada.',
} as const;

function hearingText(row: HrDisciplinaryCase): string {
  const mode =
    row.hearingMode === 'written' || row.hearingMode === 'absent' ? row.hearingMode : 'verbal';
  return HEARING_TEXT[mode].replace('{fecha}', shownDate(row.hearingOn));
}

/** La sanción en una frase; sin fecha de inicio, la suspensión no la menciona. */
export function sanctionSentence(
  value: string | null,
  days: number | null,
  startsOn: Date | null,
): string {
  const decision = disciplinaryDecisionSchema.parse(value);
  if (decision === 'warning') return 'Se impone llamado de atención escrito.';
  if (decision === 'suspension') {
    const from = startsOn === null ? '' : ` a partir del ${shownDate(startsOn)}`;
    return `Se impone suspensión del contrato de trabajo, sin remuneración, por ${String(days ?? 0)} días${from} (artículo 112 del Código Sustantivo del Trabajo).`;
  }
  if (decision === 'dismissal')
    return 'Se da por terminado el contrato de trabajo con justa causa.';
  return DISCIPLINARY_DECISIONS.archive;
}

function outcomeOf(row: HrDisciplinaryCase): string {
  return sanctionSentence(row.decision, row.suspensionDays, row.suspensionStartsOn);
}

export async function decisionHtml(
  tx: TenantTransaction,
  cipher: FieldCipher,
  row: HrDisciplinaryCase,
): Promise<DisciplinaryHtml> {
  const faults = await caseFaults(tx, row.id);
  const evidence = await caseEvidence(tx, row.id);
  const body = decisionBody({
    company: (await companyIdentity(tx)).legalName,
    code: row.code,
    decidedOn: shownDate(row.decidedOn),
    employee: await partyOf(tx, row.employeeId),
    facts: reveal(cipher, row, 'facts', row.factsEncrypted) ?? '',
    // El término de defensa corre desde la notificación, no desde la fecha de la citación.
    citedOn: shownDate(row.notifiedOn ?? row.citedOn),
    hearing: hearingText(row),
    evidence: evidence.map(
      (item) =>
        `${item.file_name} (${item.party === 'company' ? 'de la empresa' : 'del colaborador'})`,
    ),
    proven: faults.filter((fault) => fault.proven),
    reasoning: reveal(cipher, row, 'reasoning', row.reasoningEncrypted) ?? '',
    outcome: outcomeOf(row),
    dismissal: row.decision === 'dismissal',
    archived: row.decision === 'archive',
    signer: await signerOf(tx, row),
  });
  return page(tx, row, DECISION_FORMAT, body);
}
