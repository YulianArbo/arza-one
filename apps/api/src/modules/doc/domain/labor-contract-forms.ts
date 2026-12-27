import type { FormDefinition } from '@arza/contracts';

import { long, section, type PilotForm } from './form-builders.js';

// Formatos oficiales de los contratos laborales y sus otrosíes (B52, etapa 4). La plataforma los
// llena con la ficha del colaborador y las condiciones que escribe Talento Humano; el PDF sale del
// Word oficial, copiado del documento controlado. Las claves son las variables de ese Word.

const LABELS = {
  apoyo_dual: 'Apoyo en modalidad dual',
  area_practica: 'Área de práctica',
  arl: 'ARL',
  autorizacion_inspector: 'Autorización del Inspector de Trabajo',
  auxilio: 'Auxilio de transporte o de conectividad',
  auxilio_conectividad: 'Auxilio mensual de conectividad',
  cargo: 'Cargo',
  cargo_anterior: 'Cargo anterior',
  cargo_nuevo: 'Cargo nuevo',
  causa_termino: 'Causa del término fijo',
  centro: 'Centro de formación',
  cesantias: 'Fondo de cesantías',
  ciudad: 'Ciudad',
  conectividad: 'Requisitos de conectividad',
  confianza: 'Cargo de dirección, confianza o manejo',
  contrato: 'Contrato que se modifica',
  correo: 'Correo electrónico',
  criterio_terminacion: 'Criterio objetivo de terminación',
  cuota_sena: 'Cuenta para la cuota de aprendices',
  dias: 'Días de teletrabajo',
  direccion: 'Dirección',
  documento: 'Documento de identidad',
  dotacion: 'Dotación',
  duracion_encargo: 'Duración del encargo',
  duracion_meses: 'Duración estimada en meses',
  emergencia: 'Contacto de emergencia',
  empresa_correo: 'Correo de la empresa',
  empresa_nit: 'NIT de la empresa',
  empresa_representante: 'Representante de la empresa',
  empresa_representante_documento: 'Documento del representante de la empresa',
  entregables: 'Entregables o hitos',
  eps: 'EPS',
  equipos: 'Equipos asignados',
  fecha_contrato: 'Fecha del contrato',
  fecha_efecto: 'Fecha de efecto',
  fecha_fin: 'Fecha de terminación',
  fecha_inicio: 'Fecha de inicio',
  fecha_nacimiento: 'Fecha de nacimiento',
  ficha_matricula: 'Ficha o matrícula',
  firma_anio: 'Año de firma',
  firma_dia: 'Día de firma',
  firma_mes: 'Mes de firma',
  funciones: 'Funciones',
  horario: 'Horario',
  horas_semana: 'Horas semanales',
  institucion: 'Institución de formación',
  jefe: 'Jefe inmediato',
  lectiva_fin: 'Fin de la etapa lectiva',
  lectiva_inicio: 'Inicio de la etapa lectiva',
  lugar: 'Lugar de trabajo',
  modalidad: 'Modalidad de trabajo',
  modalidad_formacion: 'Modalidad de formación',
  nivel: 'Nivel de formación',
  nombre: 'Nombre completo',
  obra: 'Obra o labor',
  pensiones: 'Fondo de pensiones',
  periodicidad: 'Periodicidad del pago',
  periodo_prueba: 'Período de prueba',
  practica_fin: 'Fin de la etapa práctica',
  practica_inicio: 'Inicio de la etapa práctica',
  primera_vez: 'Primera vez en teletrabajo',
  programa: 'Programa de formación',
  representante_documento: 'Documento del representante legal',
  representante_nombre: 'Representante legal del aprendiz',
  representante_parentesco: 'Parentesco',
  salario: 'Salario',
  salario_anterior: 'Salario anterior',
  salario_integral: 'Salario integral',
  salario_nuevo: 'Salario nuevo',
  software: 'Programas asignados',
  solicitud_movilidad: 'Solicitud de movilidad',
  telefono: 'Teléfono',
  termino_inicial: 'Término inicial',
  tipo_modificacion: 'Tipo de modificación',
  tipo_salario: 'Tipo de salario',
  tipo_teletrabajador: 'Tipo de teletrabajador',
  tutor_cargo: 'Cargo del tutor',
  tutor_nombre: 'Tutor en la empresa',
} as const;
type LaborFormKey = keyof typeof LABELS;
const COMPANY: readonly LaborFormKey[] = [
  'empresa_nit',
  'empresa_representante',
  'empresa_representante_documento',
  'empresa_correo',
];
const SIGNED_ON: readonly LaborFormKey[] = ['firma_dia', 'firma_mes', 'firma_anio'];
const PERSON: readonly LaborFormKey[] = [
  'nombre',
  'documento',
  'direccion',
  'ciudad',
  'correo',
  'telefono',
  'eps',
  'pensiones',
  'cesantias',
  'emergencia',
];
const WORKPLACE: readonly LaborFormKey[] = ['fecha_inicio', 'modalidad', 'lugar', 'horario'];
const LABOR: readonly LaborFormKey[] = [
  'cargo',
  ...WORKPLACE,
  'salario',
  'periodicidad',
  'auxilio',
  'dotacion',
  'confianza',
];
const APPRENTICE: readonly LaborFormKey[] = [
  ...WORKPLACE,
  'fecha_nacimiento',
  'representante_nombre',
  'representante_documento',
  'representante_parentesco',
  'autorizacion_inspector',
  'institucion',
  'centro',
  'programa',
  'nivel',
  'modalidad_formacion',
  'ficha_matricula',
  'lectiva_inicio',
  'lectiva_fin',
  'practica_inicio',
  'practica_fin',
  'fecha_fin',
  'apoyo_dual',
  'horas_semana',
  'tutor_nombre',
  'tutor_cargo',
  'area_practica',
  'cuota_sena',
];
const TELEWORK: readonly LaborFormKey[] = [
  'fecha_efecto',
  'primera_vez',
  'tipo_teletrabajador',
  'lugar',
  'dias',
  'horario',
  'equipos',
  'software',
  'conectividad',
  'auxilio_conectividad',
  'arl',
  'fecha_contrato',
];
const POSITION: readonly LaborFormKey[] = [
  'contrato',
  'fecha_contrato',
  'cargo_anterior',
  'salario_anterior',
  'tipo_modificacion',
  'cargo_nuevo',
  'salario_nuevo',
  'jefe',
  'modalidad',
  'fecha_efecto',
  'duracion_encargo',
  'solicitud_movilidad',
];

function definition(person: readonly LaborFormKey[], terms: readonly LaborFormKey[]) {
  const fields = (keys: readonly LaborFormKey[]) => keys.map((key) => long(key, LABELS[key]));
  return {
    sections: [
      section('empresa', 'Empresa', fields([...COMPANY, ...SIGNED_ON])),
      section('persona', 'Colaborador', fields(person)),
      section('condiciones', 'Condiciones', fields(terms)),
    ],
  } satisfies FormDefinition;
}

function laborForm(
  code: string,
  name: string,
  terms: readonly LaborFormKey[],
  person = PERSON,
): PilotForm {
  return {
    template: {
      code,
      name,
      definition: definition(person, terms),
      layout: { orientation: 'portrait' },
      workflow_key: null,
      classification: 'confidential',
      // Un otrosí también es del contrato laboral que modifica.
      entity_type: 'hr_contract',
    },
    fillMode: 'system',
    outputCode: null,
  };
}

const IDENTITY: readonly LaborFormKey[] = ['nombre', 'documento'];
const END: readonly LaborFormKey[] = ['periodo_prueba', 'salario_integral'];

export const LABOR_FORMS: readonly PilotForm[] = [
  laborForm('CT-GTH-001', 'Contrato Laboral a Término Indefinido', [
    ...LABOR,
    'funciones',
    'tipo_salario',
  ]),
  laborForm('CT-GTH-003', 'Contrato de Aprendizaje', APPRENTICE),
  laborForm('CT-GTH-004', 'Contrato Laboral a Término Fijo', [
    ...LABOR,
    'termino_inicial',
    'fecha_fin',
    'causa_termino',
    ...END,
  ]),
  laborForm('CT-GTH-005', 'Contrato Laboral por Obra o Labor', [
    ...LABOR,
    'obra',
    'entregables',
    'criterio_terminacion',
    'duracion_meses',
    ...END,
  ]),
  laborForm('AN-GTH-001', 'Otrosí de Teletrabajo', TELEWORK, IDENTITY),
  laborForm('AN-GTH-002', 'Otrosí de Cargo, Funciones y Salario', POSITION, IDENTITY),
];
