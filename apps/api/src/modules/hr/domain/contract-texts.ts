import {
  amountInWords,
  GUARDIAN_RELATIONSHIPS,
  PAY_FREQUENCIES,
  POSITION_CHANGE_KINDS,
  TELEWORK_KINDS,
  termDays,
  TRAINING_LEVELS,
  TRAINING_MODES,
  type AmendmentDocumentTerms,
  type ContractTerms,
} from '@arza/contracts';
import { pesos, printedDate } from '@arza/templates';

// Lo que se escribe en cada espacio de los formatos oficiales de contratos y otrosíes laborales
// (B52, etapa 4). Las claves son las variables del Word; todo sale como texto, listo para imprimir.

export type Texts = Readonly<Record<string, string>>;

const NOT_APPLICABLE = 'No aplica';

const yesNo = (value: boolean): string => (value ? 'SÍ' : 'NO');

/** El salario en números y en letras, como lo piden los contratos. */
export function salaryText(salary: string): string {
  return `${pesos(salary)} (${amountInWords(salary)})`;
}

function trialText(days: number): string {
  return days === 0 ? 'No se pacta período de prueba' : `${String(days)} días calendario`;
}

type LaborTerms = Exclude<ContractTerms, { type: 'apprenticeship' }>;
type ApprenticeTerms = Extract<ContractTerms, { type: 'apprenticeship' }>;

export interface ContractFacts {
  readonly startsOn: string;
  readonly endsOn: string | null;
  readonly salary: string;
  readonly birthDate: string | null;
}

function laborTexts(terms: LaborTerms, facts: ContractFacts): Texts {
  return {
    salario: salaryText(facts.salary),
    periodicidad: PAY_FREQUENCIES[terms.pay_frequency],
    auxilio: yesNo(terms.transport_aid),
    dotacion: yesNo(terms.work_clothing),
    confianza: yesNo(terms.trust_position),
    salario_integral: yesNo(terms.integral_salary),
    tipo_salario: terms.integral_salary ? 'integral' : 'ordinario',
  };
}

function kindTexts(terms: LaborTerms, { startsOn, endsOn }: ContractFacts): Texts {
  switch (terms.type) {
    case 'indefinite':
      return { funciones: terms.functions };
    case 'fixed':
      return {
        termino_inicial:
          endsOn === null ? '' : `${String(termDays(startsOn, endsOn))} días calendario`,
        fecha_fin: endsOn === null ? '' : printedDate(endsOn),
        causa_termino: terms.cause,
        periodo_prueba: trialText(terms.trial_days),
      };
    case 'work':
      return {
        obra: terms.work_description,
        entregables: terms.deliverables,
        criterio_terminacion: terms.completion_criterion,
        duracion_meses: String(terms.estimated_months),
        periodo_prueba: trialText(terms.trial_days),
      };
  }
}

function guardianTexts({ minor }: ApprenticeTerms): Texts {
  if (minor === null) {
    return {
      representante_nombre: NOT_APPLICABLE,
      representante_documento: 'aprendiz mayor de edad',
      representante_parentesco: NOT_APPLICABLE,
      autorizacion_inspector: `${NOT_APPLICABLE}: aprendiz mayor de edad`,
    };
  }
  return {
    representante_nombre: minor.guardian_name,
    representante_documento: minor.guardian_document,
    representante_parentesco: GUARDIAN_RELATIONSHIPS[minor.guardian_relationship],
    autorizacion_inspector: `N.º ${minor.number} del ${printedDate(minor.issued_on)}`,
  };
}

function apprenticeTexts(terms: ApprenticeTerms, facts: ContractFacts): Texts {
  const dual = terms.training_mode === 'dual';
  return {
    ...guardianTexts(terms),
    fecha_nacimiento: facts.birthDate === null ? '' : printedDate(facts.birthDate),
    fecha_fin: facts.endsOn === null ? '' : printedDate(facts.endsOn),
    institucion: terms.institution,
    centro: terms.center,
    programa: terms.program,
    nivel: TRAINING_LEVELS[terms.level],
    modalidad_formacion: TRAINING_MODES[terms.training_mode],
    ficha_matricula: terms.enrollment,
    lectiva_inicio: printedDate(terms.school_starts_on),
    lectiva_fin: printedDate(terms.school_ends_on),
    practica_inicio: printedDate(terms.practice_starts_on),
    practica_fin: printedDate(terms.practice_ends_on),
    apoyo_dual: dual ? '75 % del SMMLV el primer año y 100 % el segundo' : NOT_APPLICABLE,
    horas_semana: String(terms.weekly_hours),
    tutor_nombre: terms.tutor_name,
    tutor_cargo: terms.tutor_position,
    area_practica: terms.practice_area,
    cuota_sena: yesNo(terms.sena_quota),
  };
}

/** Las condiciones particulares del contrato, según su tipo. */
export function termsTexts(terms: ContractTerms, facts: ContractFacts): Texts {
  const common = {
    fecha_inicio: printedDate(facts.startsOn),
    lugar: terms.workplace,
    horario: terms.schedule,
  };
  if (terms.type === 'apprenticeship') return { ...common, ...apprenticeTexts(terms, facts) };
  return { ...common, ...laborTexts(terms, facts), ...kindTexts(terms, facts) };
}

/** Las condiciones de un otrosí de teletrabajo o de cargo y salario. */
export function amendmentTexts(terms: AmendmentDocumentTerms): Texts {
  if (terms.kind === 'telework') {
    return {
      primera_vez: yesNo(terms.first_time),
      tipo_teletrabajador: TELEWORK_KINDS[terms.telework_kind],
      lugar: terms.workplace,
      dias: terms.days,
      horario: terms.schedule,
      equipos: terms.equipment,
      software: terms.software,
      conectividad: terms.connectivity,
      auxilio_conectividad: pesos(terms.monthly_aid),
    };
  }
  return {
    tipo_modificacion: POSITION_CHANGE_KINDS[terms.change_kind],
    jefe: terms.manager,
    duracion_encargo: terms.acting_until ?? NOT_APPLICABLE,
    solicitud_movilidad: terms.mobility_request ?? 'Sin solicitud asociada',
  };
}
