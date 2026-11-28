import type {
  CreateFormTemplate,
  FormDefinition,
  FormFillMode,
  TableColumn,
} from '@arza/contracts';

import { choice, date, field, long, section, text, yesNo } from './form-builders.js';

// Formatos digitalizados primero en B49 (decisión 17), con los campos del original oficial:
// FT-SGC-006 Acta de Reunión y FT-GTH-096 Certificado Laboral. Su PDF sale de la plantilla de Word
// copiada del original (E3), con su encabezado; Calidad puede ajustar los campos en el diseñador.

export const MEETING_MINUTES_CODE = 'FT-SGC-006';
export const EMPLOYMENT_CERTIFICATE_CODE = 'FT-GTH-096';

const column = (key: string, label: string, type: TableColumn['type'] = 'text'): TableColumn => ({
  key,
  label,
  type,
});

function table(key: string, label: string, columns: TableColumn[], required = false) {
  return field({ key, label, type: 'table', required, columns });
}

export const MEETING_MINUTES: FormDefinition = {
  sections: [
    section('reunion', 'Datos de la reunión', [
      field({
        key: 'numero',
        label: 'Acta N.º',
        type: 'text',
        required: true,
        help: 'ACT-[PROCESO]-AAAA-NN, por proceso y año.',
      }),
      date('fecha', 'Fecha', true),
      choice(
        'tipo',
        'Tipo de reunión',
        [
          'Comité directivo',
          'Comité comercial',
          'Comité de innovación',
          'Apertura / cierre de auditoría',
          'Revisión de sprint',
          'Cliente',
          'Otra',
        ],
        true,
      ),
      text('hora', 'Hora inicio / fin'),
      text('lugar', 'Lugar / medio', true),
      text('preside', 'Preside', true),
      text('secretario', 'Secretario', true),
      long('objetivo', 'Objetivo de la reunión', true),
    ]),
    section('asistentes', '1. Asistentes', [
      table(
        'asistentes',
        'Asistentes',
        [
          column('nombre', 'Nombre'),
          column('cargo', 'Cargo / organización'),
          column('firma', 'Firma o confirmación'),
        ],
        true,
      ),
    ]),
    section('agenda', '2. Agenda', [table('agenda', 'Temas', [column('tema', 'Tema')], true)]),
    section('seguimiento', '3. Seguimiento a compromisos anteriores', [
      table('seguimiento', 'Compromisos anteriores', [
        column('compromiso', 'Compromiso'),
        column('responsable', 'Responsable'),
        column('estado', 'Estado (cumplido, en curso, vencido)'),
      ]),
    ]),
    section('desarrollo', '4. Desarrollo de la reunión', [
      table('desarrollo', 'Puntos', [column('punto', 'Punto'), column('sintesis', 'Síntesis')]),
    ]),
    section('decisiones', '5. Decisiones adoptadas', [
      table('decisiones', 'Decisiones', [column('decision', 'Decisión')]),
    ]),
    section('compromisos', '6. Compromisos', [
      table('compromisos', 'Compromisos', [
        column('accion', 'Acción'),
        column('responsable', 'Responsable'),
        column('fecha_limite', 'Fecha límite', 'date'),
      ]),
      text('proxima_reunion', 'Próxima reunión'),
      date('fecha_distribucion', 'Fecha de distribución del acta'),
    ]),
  ],
};

export const EMPLOYMENT_CERTIFICATE: FormDefinition = {
  sections: [
    section('certificado', 'Certificado', [
      field({
        key: 'numero',
        label: 'Certificado N.º',
        type: 'text',
        required: true,
        help: 'CER-AAAA-NNNN.',
      }),
      date('fecha_expedicion', 'Fecha de expedición', true),
      choice('tipo', 'Tipo', ['Con salario', 'Sin salario', 'Con funciones'], true),
      choice('solicitado_por', 'Solicitado por', ['Colaborador', 'Terminación del contrato'], true),
    ]),
    section('colaborador', 'Datos del colaborador', [
      text('nombre', 'Nombre completo', true),
      text('documento', 'Tipo y número de documento', true),
      choice('vinculacion', 'Vinculación (labora o laboró)', ['labora', 'laboró'], true),
      text('cargo', 'Cargo actual o último cargo', true),
      field({
        key: 'tipo_contrato',
        label: 'Tipo de contrato',
        type: 'text',
        required: true,
        help: 'Como va en la frase: «término indefinido», «término fijo»…',
      }),
      date('fecha_inicio', 'Desde', true),
      date('fecha_fin', 'Hasta (si ya terminó)'),
      field({
        key: 'salario',
        label: 'Salario básico mensual',
        type: 'number',
        help: 'Solo si el certificado es con salario.',
      }),
      long('funciones', 'Funciones principales (solo si se piden)'),
      table('cargos', 'Cargos desempeñados', [
        column('cargo', 'Cargo desempeñado'),
        column('desde', 'Desde', 'date'),
        column('hasta', 'Hasta', 'date'),
      ]),
    ]),
    section('expedicion', 'Expedición', [
      field({
        key: 'destinatario',
        label: 'Con destino a',
        type: 'text',
        required: true,
        help: '«A quien interese», salvo que el colaborador indique una entidad.',
      }),
      text('elaboro', 'Elaboró (Talento Humano)', true),
      yesNo('verificado', 'Verificado contra historia laboral y nómina'),
    ]),
  ],
};

/** Entradas de la semilla de formatos (misma forma que PilotForm). */
export const PRIORITY_FORMS: readonly {
  readonly template: Omit<CreateFormTemplate, 'output_template_id' | 'document_id'>;
  readonly fillMode: FormFillMode;
  readonly outputCode: string | null;
}[] = [
  {
    template: {
      code: MEETING_MINUTES_CODE,
      name: 'Acta de Reunión',
      definition: MEETING_MINUTES,
      layout: { orientation: 'portrait' },
      workflow_key: null,
      classification: 'internal',
      entity_type: null,
    },
    fillMode: 'manual',
    outputCode: null,
  },
  {
    template: {
      code: EMPLOYMENT_CERTIFICATE_CODE,
      name: 'Certificado Laboral',
      definition: EMPLOYMENT_CERTIFICATE,
      layout: { orientation: 'portrait' },
      workflow_key: 'doc.form_record.direction',
      classification: 'confidential',
      entity_type: null,
    },
    fillMode: 'manual',
    outputCode: null,
  },
];
