// Ficha de cada contrato oficial (B52, etapa 4): los datos propios del formato aprobado que no están
// en el contrato, en Terceros ni en la empresa. Las usan el asistente, que los pide, y la API, que
// los exige y con ellos llena el Word oficial. Las claves son las variables {así} de ese Word.

export interface ContractFormField {
  readonly key: string;
  readonly label: string;
  readonly help?: string;
  /** Texto corto si no se dice otra cosa. */
  readonly kind?: 'long' | 'date' | 'money' | 'integer';
  /** Se elige de esta lista; el texto elegido es el que se imprime. */
  readonly options?: readonly string[];
  /** Puede quedar vacío: el documento dice «No aplica». */
  readonly optional?: boolean;
}

const CONTACT_HELP = 'Nombre, correo y teléfono.';

const PAYMENT_DAYS: ContractFormField = {
  key: 'plazo_pago',
  label: 'Plazo de pago de las facturas, en días',
  kind: 'integer',
  help: 'Días calendario desde que se recibe la factura.',
};

const PHONE: ContractFormField = { key: 'telefono_contacto', label: 'Teléfono del contratista' };

const FRAMEWORK: readonly ContractFormField[] = [
  {
    key: 'gerente_cuenta',
    label: 'Gerente de cuenta de la empresa',
    help: CONTACT_HELP,
  },
  { key: 'contacto_tecnico', label: 'Contacto técnico del cliente', help: CONTACT_HELP },
  {
    key: 'contacto_facturacion',
    label: 'Contacto del cliente para facturación',
    help: CONTACT_HELP,
  },
  { key: 'vigencia', label: 'Vigencia inicial', help: 'Por ejemplo: doce (12) meses.' },
  {
    key: 'tarifa',
    label: 'Tarifa de referencia por hora',
    help: 'Con el valor de cada rol si son distintos.',
  },
  PAYMENT_DAYS,
  {
    key: 'anexos',
    label: 'Anexos vigentes',
    kind: 'long',
    optional: true,
    help: 'Por ejemplo: Orden de servicio No. 1 y anexo de niveles de servicio.',
  },
];

const SAAS: readonly ContractFormField[] = [
  {
    key: 'contacto_tecnico',
    label: 'Administrador de la cuenta por el cliente',
    help: CONTACT_HELP,
  },
  { key: 'producto', label: 'Nombre del producto' },
  { key: 'plan', label: 'Plan contratado' },
  { key: 'usuarios', label: 'Usuarios autorizados', kind: 'integer' },
  { key: 'modulos', label: 'Módulos incluidos', kind: 'long' },
  {
    key: 'almacenamiento',
    label: 'Almacenamiento y límites de uso',
    help: 'Por ejemplo: 500 GB y 10.000 transacciones al mes.',
  },
  { key: 'periodicidad', label: 'Periodicidad de la suscripción', options: ['Mensual', 'Anual'] },
  {
    key: 'preaviso',
    label: 'Días de aviso para no renovar',
    kind: 'integer',
    help: 'Con cuántos días de anticipación se avisa que no se renueva.',
  },
  {
    key: 'fecha_facturacion',
    label: 'Cuándo se factura',
    help: 'Por ejemplo: el día 1 de cada mes.',
  },
  {
    key: 'disponibilidad',
    label: 'Disponibilidad garantizada',
    help: 'Por ejemplo: 99,5 % mensual, sin contar los mantenimientos programados.',
  },
  { key: 'canal_soporte', label: 'Canal de soporte' },
  { key: 'horario_soporte', label: 'Horario de soporte' },
  {
    key: 'tiempos_respuesta',
    label: 'Tiempos de respuesta',
    kind: 'long',
    help: 'Según la gravedad. Por ejemplo: crítica 2 horas, alta 8 horas.',
  },
  { key: 'nube', label: 'Proveedores de nube' },
  { key: 'paises_alojamiento', label: 'Países donde se alojan los datos' },
  {
    key: 'transferencia_internacional',
    label: '¿Los datos personales salen del país?',
    options: ['Sí', 'No'],
  },
];

const NDA: readonly ContractFormField[] = [
  {
    key: 'calidad_contraparte',
    label: 'Calidad en que actúa la contraparte',
    options: ['Cliente prospecto', 'Aliado comercial', 'Proveedor', 'Inversionista'],
  },
  {
    key: 'vigencia',
    label: 'Vigencia del acuerdo',
    help: 'Por ejemplo: dos (2) años desde la fecha de suscripción.',
  },
  {
    key: 'clausula_penal',
    label: 'Valor de la cláusula penal',
    help: 'En pesos o en salarios mínimos. Por ejemplo: veinte (20) SMMLV.',
  },
];

const SERVICE_ORDER: readonly ContractFormField[] = [
  {
    key: 'contrato_marco',
    label: 'Contrato marco',
    help: 'El código del contrato al que pertenece esta orden. Por ejemplo: CTR-2026-0001.',
  },
  { key: 'fecha_contrato_marco', label: 'Fecha del contrato marco', kind: 'date' },
  { key: 'entregables', label: 'Entregables', kind: 'long' },
  {
    key: 'exclusiones',
    label: 'Fuera de alcance',
    kind: 'long',
    help: 'Lo que esta orden no incluye. Escribirlo evita discusiones después.',
  },
  { key: 'hitos', label: 'Hitos y fechas de entrega', kind: 'long' },
  { key: 'roles', label: 'Roles asignados' },
  { key: 'dedicacion', label: 'Dedicación', help: 'Tiempo completo, medio tiempo o por hitos.' },
  {
    key: 'contacto_proveedor',
    label: 'Contacto técnico de la empresa',
    help: 'Nombre y correo.',
  },
  {
    key: 'modalidad_tarifa',
    label: 'Modalidad de tarifa',
    options: ['Fija por proyecto', 'Por hora-hombre', 'Retainer mensual'],
  },
  PAYMENT_DAYS,
  {
    key: 'revision_entregables',
    label: 'Tiempo para revisar los entregables',
    help: 'Por ejemplo: 5 días hábiles.',
  },
  { key: 'aplica_sla', label: '¿Aplica anexo de niveles de servicio?', options: ['Sí', 'No'] },
  {
    key: 'propiedad_intelectual',
    label: 'Propiedad intelectual distinta a la del contrato marco',
    kind: 'long',
    optional: true,
    help: 'Déjelo vacío si aplica lo pactado en el contrato marco.',
  },
];

const ACCOUNTING: readonly ContractFormField[] = [
  PHONE,
  { key: 'contador_nombre', label: 'Contador responsable' },
  { key: 'contador_tarjeta', label: 'Número de la tarjeta profesional' },
  {
    key: 'certificado_contador',
    label: 'Certificado de la Junta Central de Contadores',
    help: 'Número y fecha. No puede tener más de 90 días.',
  },
  {
    key: 'regimen_contratista',
    label: 'Régimen tributario del contratista',
    options: ['Responsable de IVA', 'No responsable de IVA', 'Régimen simple de tributación'],
  },
  { key: 'honorarios', label: 'Honorarios mensuales en pesos', kind: 'money' },
  { key: 'software_contable', label: 'Programa contable y de nómina electrónica' },
  {
    key: 'marco_contable',
    label: 'Marco técnico contable',
    options: ['Grupo 2, NIIF para pymes', 'Grupo 3, microempresas'],
  },
  {
    key: 'regimen_empresa',
    label: 'Régimen tributario de la empresa',
    options: ['Ordinario', 'Simple de tributación'],
  },
  { key: 'reuniones', label: 'Visitas o reuniones', help: 'Por ejemplo: una mensual de cierre.' },
  {
    key: 'poliza',
    label: 'Póliza de responsabilidad civil profesional',
    help: 'Escriba «Sí» con su valor, o «No».',
  },
];

const CONTRACTOR: readonly ContractFormField[] = [
  PHONE,
  {
    key: 'iva_contratista',
    label: 'Responsabilidad de IVA del contratista',
    options: ['Responsable de IVA', 'No responsable de IVA', 'Régimen simple de tributación'],
  },
  {
    key: 'cuenta_bancaria',
    label: 'Cuenta para el pago',
    help: 'Si no quiere repetir el número, escriba: la de la certificación bancaria entregada.',
  },
  { key: 'entregables', label: 'Entregables', kind: 'long' },
  { key: 'modalidad_ejecucion', label: 'Modalidad', options: ['Presencial', 'Remoto', 'Mixta'] },
  {
    key: 'lugar_ejecucion',
    label: 'Lugar de ejecución',
    optional: true,
    help: 'Déjelo vacío si es remoto.',
  },
  {
    key: 'arl_clase',
    label: 'Clase de riesgo de ARL',
    options: ['Clase I', 'Clase II', 'Clase III', 'Clase IV', 'Clase V'],
    help: 'Es obligatoria si el contrato dura más de un mes.',
  },
];

/** Cómo actúa la empresa en la transmisión de datos personales. */
export const DATA_ROLES = {
  controller: 'Responsable: entrega datos a un proveedor',
  processor: 'Encargado: trata datos de un cliente',
} as const;

const DATA_TRANSFER: readonly ContractFormField[] = [
  {
    key: 'papel_empresa',
    label: 'La empresa actúa como',
    options: [DATA_ROLES.controller, DATA_ROLES.processor],
  },
  {
    key: 'oficial_empresa',
    label: 'Oficial de protección de datos de la empresa',
    help: 'Nombre y correo.',
  },
  {
    key: 'oficial_contraparte',
    label: 'Oficial de protección de datos de la otra parte',
    help: 'Nombre y correo.',
  },
  {
    key: 'contrato_principal',
    label: 'Contrato principal',
    help: 'El código y el objeto del contrato por el que se comparten los datos.',
  },
  {
    key: 'titulares',
    label: 'Titulares de los datos',
    help: 'Por ejemplo: clientes, trabajadores y proveedores.',
  },
  {
    key: 'categorias_datos',
    label: 'Categorías de datos',
    kind: 'long',
    help: 'Diga expresamente si hay datos sensibles o de menores de edad.',
  },
  {
    key: 'operaciones',
    label: 'Operaciones de tratamiento',
    kind: 'long',
    help: 'Por ejemplo: recolección, almacenamiento, consulta y supresión.',
  },
  {
    key: 'lugar_tratamiento',
    label: 'Lugar del tratamiento',
    help: 'Ciudad, proveedor de nube y país.',
  },
  {
    key: 'subencargados',
    label: 'Subencargados autorizados',
    kind: 'long',
    optional: true,
    help: 'Nombre, servicio y país de cada uno. Déjelo vacío si no hay.',
  },
];

export const CONTRACT_FORMS: Readonly<Record<string, readonly ContractFormField[]>> = {
  'CT-COM-001': FRAMEWORK,
  'CT-COM-002': SAAS,
  'CT-COM-003': NDA,
  'OS-COM-001': SERVICE_ORDER,
  'CT-FIN-001': ACCOUNTING,
  'CT-GTH-002': CONTRACTOR,
  'CT-DG-001': DATA_TRANSFER,
};
