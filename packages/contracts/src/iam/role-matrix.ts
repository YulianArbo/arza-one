import {
  PERMISSION_GROUPS,
  PERMISSIONS,
  permissionDefinition,
  type PermissionCode,
  type PermissionDefinition,
} from './permissions.js';

// Permisos de los roles del sistema (numerales 15.2 y 15.3). La matriz por módulo se transcribe
// igual que en el manual y de ella se deduce cada permiso según su nivel (permission-types.ts).
// Los permisos sensibles solo los reciben los roles que el numeral 15.2 nombra (EXTRAS).

/** Columnas de la matriz del numeral 15.3, en su orden. */
const MATRIX_COLUMNS = [
  'DIRECCION',
  'ADMIN_PLATAFORMA',
  'CALIDAD',
  'COMERCIAL',
  'LIDER_TECNICO',
  'EQUIPO_PROYECTO',
  'SERVICIO',
  'ADMIN_FINANCIERO',
  'CONTADOR',
  'TALENTO_HUMANO',
  'SST',
  'OFICIAL_DATOS',
  'COLABORADOR',
  'AUDITOR',
] as const;

export type InternalRoleCode = (typeof MATRIX_COLUMNS)[number];
export type PortalRoleCode = 'CLIENTE_ADMIN' | 'CLIENTE_USUARIO';
/** Rol que solo existe en la empresa que opera la plataforma (B48, decisión 1). */
export type PlatformRoleCode = 'OPERADOR_PLATAFORMA';
export type SystemRoleCode = InternalRoleCode | PortalRoleCode | PlatformRoleCode;

/**
 * Matriz del numeral 15.3: C crear y editar, L leer, A aprobar, P solo lo propio, - sin acceso.
 * Columnas: DIR ADM CAL COM TEC EQP SAC FIN CON GTH SST DAT COL AUD.
 */
const MATRIX: Readonly<Record<string, string>> = {
  core: '  L  CA L  L  L  L  L  L  L  L  L  L  L  L',
  iam: '   L  CA -  -  -  -  -  -  -  -  -  -  P  L',
  party: ' L  L  L  C  L  P  C  C  L  C  -  L  -  L',
  doc: '   LA L  CA C  C  P  C  C  L  C  C  C  P  L',
  wf: '    LA CA C  P  P  P  P  P  P  P  P  P  P  L',
  crm: '   LA -  L  CA L  -  L  L  -  -  -  -  -  L',
  contract: 'CA -  L  C  L  -  L  L  L  P  -  -  P  L',
  project: 'L  -  L  L  CA P  L  L  -  -  -  -  -  L',
  service: 'L  -  L  L  C  P  CA -  -  -  -  -  P  L',
  finance: 'LA -  -  L  -  -  -  CA L  -  -  -  P  L',
  purchase: 'LA -  L  P  P  P  P  CA L  P  P  -  P  L',
  hr: '    LA -  -  -  -  -  -  -  -  CA -  -  P  L',
  sst: '   L  -  L  -  -  -  -  -  -  L  CA -  P  L',
  qms: '   LA -  CA P  P  P  P  P  -  P  P  P  P  L',
  innovation: 'LA -  CA P  C  P  P  -  -  -  -  -  P  L',
  dashboard: 'L  -  L  P  P  -  P  P  P  P  P  P  -  L',
  web: '   LA C  L  C  -  -  -  -  -  -  -  CA -  L',
  privacy: 'LA -  L  -  -  -  -  -  -  -  -  CA P  L',
  audit: ' L  L  L  -  -  -  -  -  -  -  -  L  -  L',
  ai: '    L  CA CA L  L  L  L  L  L  L  L  L  L  L',
};

/** Permisos sensibles (nivel restricted) y su porqué en el numeral 15.2. */
const EXTRAS: Readonly<Partial<Record<InternalRoleCode, readonly PermissionCode[]>>> = {
  // «Aprobaciones de alto nivel».
  // Las compras del tramo alto las aprueba solo la Dirección (decisión 2 del B33).
  // El salario exacto lo ven Talento humano, la Dirección y el Contador (ficha 17.13, decisión 7
  // del B35).
  // Los comunicados del acceso los publica también la Dirección (decisión del dueño, B36A).
  // La exportación completa de la empresa la pide y la descarga solo la Dirección (B48, decisión 3).
  DIRECCION: [
    'party.due_diligence.approve',
    'purchase.request.approve_high',
    'hr.salary.read',
    // Los demás buscan a cada colaborador; la lista de la planta es de la Dirección (B52).
    'hr.employee.list',
    // Contratos laborales y otrosíes en Contratos: solo la Dirección y Talento Humano (B52).
    'hr.contract.read',
    'hr.staff_report.export',
    'core.announcement.manage',
    'core.tenant.export',
    // Autoriza el retiro de soportes de la historia laboral; para eso debe poder verla (B51,
    // decisión 25).
    'hr.file.read',
    // Resuelve las impugnaciones de las decisiones disciplinarias: alguien distinto de Talento
    // humano, que decide el caso (B51, decisión 55).
    'hr.disciplinary.review',
    // Cargan capacitaciones para toda la empresa: Dirección, Calidad, Talento humano y SST (B53, D8).
    'hr.training.company',
  ],
  // Quien administra la plataforma vigila el uso del asistente (B47, decisión 6).
  ADMIN_PLATAFORMA: ['ai.request.read'],
  // Las cuentas bancarias de terceros se registran y aprueban en finanzas (doble aprobación).
  // Los parámetros los autoriza Finanzas, nunca la misma persona que los cargó (B52, etapa 5).
  ADMIN_FINANCIERO: [
    'finance.tax_parameter.approve',
    'party.bank_account.read',
    'party.bank_account.manage',
    'party.bank_account.approve',
  ],
  // «Lectura financiera, exportaciones contables, parámetros tributarios».
  // El cierre de periodo lo hace también el Contador (decisión 5 del B32).
  CONTADOR: [
    'party.bank_account.read',
    'finance.export',
    'finance.tax_parameter.manage',
    'finance.tax_parameter.approve',
    'finance.period.close',
    'hr.salary.read',
  ],
  TALENTO_HUMANO: [
    'hr.file.read',
    'hr.salary.read',
    'hr.contract.read',
    'hr.staff_report.export',
    'hr.training.company',
  ],
  // La Coordinación de Calidad diligencia la verificación de RE-GTH-002: consulta las fichas y su
  // historia laboral, sin salario (B51, decisión 13).
  CALIDAD: ['hr.employee.read', 'hr.file.read', 'hr.training.company'],
  // «Incluidos los conceptos de aptitud; nunca diagnósticos».
  SST: ['sst.medical.read', 'sst.medical.manage', 'hr.training.company'],
  // «Solo lectura de evidencias y auditoría». El registro de usos del asistente es evidencia (B47).
  AUDITOR: ['audit.event.export', 'ai.request.read'],
  // Las PQRSF sobre datos personales se le trasladan (B29, decisión 5): debe poder abrirlas.
  // Activa los usos del asistente tras la evaluación de impacto y revisa su registro (B47,
  // decisiones 6 y 7).
  OFICIAL_DATOS: ['service.pqrsf.read', 'ai.use_case.manage', 'ai.request.read'],
};

/**
 * Permisos que la letra de la matriz daría, pero que el manual reserva a otro rol. Una cotización
 * con descuento sobre el tope exige aprobación de la Dirección (ficha 17.6); Comercial la elabora y
 * no la aprueba (decisión del dueño, B23). El acta de entrega la envía quien lidera (B27).
 */
const WITHHELD: Readonly<Partial<Record<InternalRoleCode, readonly PermissionCode[]>>> = {
  // Gastos, caja menor y conciliaciones los leen Finanzas, el Contador, la Dirección y el auditor;
  // Comercial solo lee facturas y presupuestos (decisión 5 del B32).
  COMERCIAL: ['crm.quote.approve', 'finance.ledger.read'],
  // El acta de entrega tiene valor ante el cliente: la envía el líder del proyecto o un Líder
  // técnico, no cualquier miembro del equipo (decisión 2 del B27).
  EQUIPO_PROYECTO: ['project.deliverable.submit'],
  // Calidad prepara el acta de revisión por la dirección; la aprueba solo la Dirección (decisión 5
  // del B39).
  CALIDAD: ['qms.review.approve'],
};

/**
 * Permisos de lectura que todo rol interno tiene, lo lea o no en la matriz: la base de conocimiento
 * es el manual de usuario de la plataforma (capítulo 22) y la ayuda del equipo (decisión 10 del B29);
 * las lecciones aprendidas son conocimiento de todo el personal (decisión 3 del B38); el
 * reglamento interno de trabajo lo lee todo colaborador en «Mi perfil» (ajuste del 20/12/2026).
 */
const EVERY_INTERNAL_ROLE: readonly PermissionCode[] = [
  'service.kb.read',
  'qms.lesson.read',
  'hr.work_rules.read',
];

/** Solo por permiso nominal además del rol (numeral 15.4, clasificación): ningún rol lo trae. */
export const NOMINAL_ONLY_PERMISSIONS: readonly PermissionCode[] = ['doc.restricted.read'];

/**
 * Permisos que nadie tiene sobre todo: cada persona atiende solo sus tareas (B15). Los reciben,
 * limitados a lo propio, los roles que actúan en el módulo (C, A o P), no quien solo lee.
 */
const ALWAYS_OWN_PERMISSIONS: readonly PermissionCode[] = ['wf.task.work'];

/** Un permiso de un rol; con own, limitado a lo propio. */
export interface RoleGrant {
  readonly code: PermissionCode;
  readonly own: boolean;
}

function lettersOf(group: string, role: InternalRoleCode): string {
  const row = MATRIX[group];
  if (row === undefined) return '-';
  return row.trim().split(/\s+/)[MATRIX_COLUMNS.indexOf(role)] ?? '-';
}

function grantedByLetters(permission: PermissionDefinition, letters: string): RoleGrant | null {
  if (ALWAYS_OWN_PERMISSIONS.includes(permission.code)) {
    return /[CAP]/.test(letters) ? { code: permission.code, own: true } : null;
  }
  const canRead = letters.includes('L') || letters.includes('C');
  const byLevel: Record<PermissionDefinition['level'], boolean> = {
    read: canRead,
    write: letters.includes('C'),
    approve: letters.includes('A'),
    manage: letters.includes('C') && letters.includes('A'),
    restricted: false,
  };
  if (byLevel[permission.level]) return { code: permission.code, own: false };
  if (letters.includes('P') && permission.ownField !== null) {
    return { code: permission.code, own: true };
  }
  return null;
}

function internalGrants(role: InternalRoleCode): RoleGrant[] {
  const fromMatrix = PERMISSIONS.flatMap((permission) => {
    const grant = grantedByLetters(permission, lettersOf(permission.group, role));
    return grant === null ? [] : [grant];
  });
  const withheld = WITHHELD[role] ?? [];
  const kept = fromMatrix.filter((grant) => !withheld.includes(grant.code));
  const extraCodes = [...(EXTRAS[role] ?? []), ...EVERY_INTERNAL_ROLE];
  const missing = extraCodes.filter((code) => !kept.some((grant) => grant.code === code));
  return [...kept, ...[...new Set(missing)].map((code) => ({ code, own: false }))];
}

const PORTAL_CODES: readonly PermissionCode[] =
  PERMISSION_GROUPS.find((group) => group.key === 'portal')?.entries.map((entry) => entry[0]) ?? [];

/** Roles del portal (numeral 15.2): el administrador del cliente todo; el usuario, lo asignado. */
const PORTAL_GRANTS: Readonly<Record<PortalRoleCode, readonly RoleGrant[]>> = {
  CLIENTE_ADMIN: PORTAL_CODES.map((code) => ({ code, own: false })),
  CLIENTE_USUARIO: (
    [
      'portal.project.read',
      'portal.ticket.create',
      'portal.ticket.read',
      'portal.personal_data.manage',
    ] as const
  ).map((code) => ({ code, own: permissionDefinition(code).ownField !== null })),
};

/**
 * El operador de la plataforma solo administra las fichas de las empresas (B48, decisiones 1 y 2):
 * no recibe nada de la matriz. Si además trabaja en la empresa, tiene también otro rol.
 */
const PLATFORM_GRANTS: readonly RoleGrant[] = (
  PERMISSION_GROUPS.find((group) => group.key === 'platform')?.entries.map((entry) => entry[0]) ??
  []
).map((code) => ({ code, own: false }));

function isPortalRole(code: SystemRoleCode): code is PortalRoleCode {
  return code === 'CLIENTE_ADMIN' || code === 'CLIENTE_USUARIO';
}

/** Permisos con que nace un rol del sistema. */
export function systemRoleGrants(code: SystemRoleCode): readonly RoleGrant[] {
  if (code === 'OPERADOR_PLATAFORMA') return PLATFORM_GRANTS;
  return isPortalRole(code) ? PORTAL_GRANTS[code] : internalGrants(code);
}

export const INTERNAL_ROLE_CODES: readonly InternalRoleCode[] = MATRIX_COLUMNS;
