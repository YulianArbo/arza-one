// Explorador de ARZA ONE en la vitrina (ajuste de la vitrina, 12/2026): una tarea por pestaña, con
// una vista dibujada con datos de ejemplo. No trae datos de empresas, clientes ni sesiones.

type SampleTone = 'neutral' | 'success' | 'warning' | 'info';

interface SampleRow {
  readonly label: string;
  readonly status: string;
  readonly tone: SampleTone;
}

export interface ShowcaseTask {
  readonly key: string;
  readonly label: string;
  readonly title: string;
  readonly text: string;
  /** Título de la vista de ejemplo. */
  readonly view: string;
  readonly rows: readonly SampleRow[];
}

export const SHOWCASE_TASKS: readonly ShowcaseTask[] = [
  {
    key: 'documentos',
    label: 'Documentos',
    title: 'La versión vigente, siempre a mano',
    text: 'Del borrador a la versión vigente, con revisión, aprobación, firma electrónica y constancia de lectura por cargo.',
    view: 'Listado maestro',
    rows: [
      { label: 'Procedimiento de compras', status: 'Vigente', tone: 'success' },
      { label: 'Manual de calidad', status: 'En revisión', tone: 'warning' },
      { label: 'Política de seguridad', status: 'Por firmar', tone: 'info' },
    ],
  },
  {
    key: 'proyectos',
    label: 'Proyectos',
    title: 'Cada proyecto con su avance a la vista',
    text: 'Tablero de tareas, horas, entregables y actas, con el cliente al tanto desde su portal.',
    view: 'Tablero del proyecto',
    rows: [
      { label: 'Levantamiento de requisitos', status: 'Terminada', tone: 'success' },
      { label: 'Diseño de pantallas', status: 'En curso', tone: 'info' },
      { label: 'Acta de entrega', status: 'Pendiente', tone: 'neutral' },
    ],
  },
  {
    key: 'comercial',
    label: 'Comercial y terceros',
    title: 'Clientes y oportunidades en una sola ficha',
    text: 'Prospectos, oportunidades por etapa, cotizaciones y contratos, con el conocimiento del tercero y sus autorizaciones.',
    view: 'Embudo de oportunidades',
    rows: [
      { label: 'Empresa de ejemplo S.A.S.', status: 'Propuesta', tone: 'info' },
      { label: 'Comercializadora demostración', status: 'Negociación', tone: 'warning' },
      { label: 'Servicios ficticios Ltda.', status: 'Ganada', tone: 'success' },
    ],
  },
  {
    key: 'aprobaciones',
    label: 'Aprobaciones y tareas',
    title: 'Nada se queda sin responder',
    text: 'Cada solicitud sigue su flujo, con tareas y plazos en días hábiles de Colombia.',
    view: 'Mis tareas',
    rows: [
      { label: 'Aprobar orden de compra', status: 'Vence hoy', tone: 'warning' },
      { label: 'Revisar contrato', status: 'En 2 días', tone: 'neutral' },
      { label: 'Firmar acta', status: 'Hecha', tone: 'success' },
    ],
  },
  {
    key: 'privacidad',
    label: 'Privacidad',
    title: 'Ley 1581 al día',
    text: 'Actividades de tratamiento, avisos con versión, autorizaciones, encargados y solicitudes de los titulares.',
    view: 'Solicitudes de titulares',
    rows: [
      { label: 'Consulta de datos', status: 'Respondida', tone: 'success' },
      { label: 'Actualización de datos', status: 'En trámite', tone: 'info' },
      { label: 'Supresión de datos', status: 'Por vencer', tone: 'warning' },
    ],
  },
  {
    key: 'auditoria',
    label: 'Auditoría',
    title: 'Trazabilidad verificable',
    text: 'Quién hizo qué, cuándo y desde dónde, en una cadena que no se puede alterar.',
    view: 'Registro de auditoría',
    rows: [
      { label: 'Aprobación de documento', status: 'Registrada', tone: 'success' },
      { label: 'Cambio de permisos', status: 'Registrada', tone: 'success' },
      { label: 'Cadena de integridad', status: 'Verificada', tone: 'info' },
    ],
  },
];

/** Otros módulos de ARZA ONE, nombrados bajo el explorador. */
export const MORE_MODULES: readonly string[] = [
  'Finanzas',
  'Compras y activos',
  'Talento humano',
  'Seguridad y salud en el trabajo',
  'Calidad',
  'Mesa de ayuda y PQRSF',
  'Portal de clientes',
  'Indicadores',
];
