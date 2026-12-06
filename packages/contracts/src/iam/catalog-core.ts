import { OWN, type PermissionGroupDefinition } from './permission-types.js';

// Anexo G, módulos del núcleo y transversales. El nivel de cada permiso decide qué roles lo
// reciben según la matriz del numeral 15.3 (ver permission-types.ts).

export const CORE_PERMISSION_GROUPS = [
  {
    key: 'core',
    label: 'Núcleo',
    module: 'M00',
    entries: [
      ['core.tenant.read', 'read', 'Ver los datos de la empresa'],
      ['core.tenant.update', 'write', 'Cambiar los datos de la empresa'],
      ['core.org.read', 'read', 'Ver sedes, procesos, cargos y centros de costo'],
      ['core.org.manage', 'write', 'Administrar sedes, procesos, cargos y centros de costo'],
      ['core.catalog.manage', 'write', 'Administrar los catálogos'],
      ['core.parameter.read', 'read', 'Ver los parámetros y el estado del sistema'],
      ['core.parameter.manage', 'write', 'Cambiar los parámetros'],
      ['core.sequence.manage', 'write', 'Administrar los consecutivos'],
      ['core.announcement.manage', 'write', 'Administrar los comunicados del acceso'],
      // B48, decisión 3: la exportación completa la pide y la descarga solo la Dirección.
      ['core.tenant.export', 'restricted', 'Exportar todos los datos de la empresa'],
    ],
  },
  {
    key: 'iam',
    label: 'Identidad y acceso',
    module: 'M01',
    entries: [
      ['iam.user.read', 'read', 'Ver los usuarios y sus roles'],
      ['iam.user.invite', 'write', 'Invitar usuarios'],
      ['iam.user.update', 'write', 'Cambiar los datos de un usuario'],
      ['iam.user.lock', 'write', 'Bloquear, desbloquear e inactivar usuarios'],
      // B51, decisión 6: la cuenta inactiva vuelve sin roles; solo Administración la reactiva.
      ['iam.user.reactivate', 'write', 'Reactivar cuentas inactivas'],
      ['iam.user.reset_mfa', 'write', 'Reiniciar el segundo factor de otra persona'],
      ['iam.role.read', 'read', 'Ver los roles y sus permisos'],
      ['iam.role.manage', 'write', 'Crear y editar roles personalizados'],
      ['iam.role.assign', 'write', 'Asignar y retirar roles'],
      ['iam.session.revoke', 'write', 'Cerrar las sesiones de otras personas'],
      ['iam.delegation.manage', 'write', 'Delegar aprobaciones', 'from_user_id'],
      ['iam.access_review.read', 'read', 'Ver el informe de revisión de accesos'],
    ],
  },
  {
    key: 'party',
    label: 'Terceros',
    module: 'M02',
    entries: [
      ['party.read', 'read', 'Ver terceros', OWN],
      ['party.create', 'write', 'Crear terceros'],
      ['party.update', 'write', 'Editar terceros'],
      ['party.merge', 'write', 'Fusionar terceros duplicados'],
      ['party.bank_account.read', 'restricted', 'Ver las cuentas bancarias de terceros'],
      ['party.bank_account.manage', 'restricted', 'Registrar cuentas bancarias de terceros'],
      ['party.bank_account.approve', 'restricted', 'Aprobar cuentas bancarias de terceros'],
      ['party.due_diligence.manage', 'write', 'Registrar el conocimiento del tercero'],
      ['party.due_diligence.approve', 'restricted', 'Aprobar el conocimiento del tercero'],
    ],
  },
  {
    key: 'doc',
    label: 'Gestión documental',
    module: 'M03',
    entries: [
      ['doc.document.read', 'read', 'Ver documentos', OWN],
      ['doc.document.create', 'write', 'Crear documentos'],
      ['doc.document.update', 'write', 'Editar documentos'],
      ['doc.version.submit', 'write', 'Enviar una versión a revisión'],
      ['doc.version.review', 'approve', 'Revisar versiones'],
      ['doc.version.approve', 'approve', 'Aprobar versiones'],
      ['doc.version.publish', 'approve', 'Publicar versiones'],
      ['doc.version.obsolete', 'approve', 'Declarar obsoleta una versión'],
      [
        'doc.restricted.read',
        'restricted',
        'Ver documentos restringidos (además, permiso nominal)',
      ],
      ['doc.change_request.create', 'write', 'Solicitar cambios documentales', OWN],
      ['doc.change_request.decide', 'approve', 'Decidir solicitudes de cambio'],
      ['doc.form_template.manage', 'manage', 'Administrar plantillas de formatos'],
      ['doc.form_record.create', 'write', 'Diligenciar formatos', OWN],
      ['doc.form_record.approve', 'approve', 'Aprobar formatos diligenciados'],
      ['doc.retention.manage', 'manage', 'Administrar la tabla de retención'],
      ['doc.disposition.approve', 'approve', 'Aprobar la disposición final de documentos'],
      ['doc.export', 'manage', 'Exportar documentos'],
    ],
  },
  {
    key: 'wf',
    label: 'Flujos y tareas',
    module: 'M04',
    entries: [
      ['wf.definition.manage', 'manage', 'Administrar flujos'],
      ['wf.task.read_all', 'read', 'Ver las tareas de todas las personas'],
      ['wf.task.reassign', 'write', 'Reasignar tareas'],
      ['wf.task.work', 'write', 'Atender sus tareas', OWN],
      ['ntf.template.manage', 'manage', 'Administrar plantillas de avisos'],
    ],
  },
  {
    key: 'dashboard',
    label: 'Tableros',
    module: 'M16',
    entries: [
      ['dashboard.executive.read', 'read', 'Ver el tablero ejecutivo'],
      ['dashboard.process.read', 'read', 'Ver tableros de proceso', OWN],
      ['dashboard.compliance.read', 'read', 'Ver el tablero de cumplimiento'],
    ],
  },
  {
    key: 'web',
    label: 'Sitio y textos legales',
    module: 'M17',
    entries: [
      ['web.page.manage', 'write', 'Editar páginas del sitio'],
      ['web.legal_text.manage', 'write', 'Editar textos legales'],
      ['web.legal_text.publish', 'approve', 'Publicar textos legales'],
      ['web.entry.read', 'read', 'Ver proyectos y noticias del sitio en cualquier estado'],
      ['web.entry.manage', 'write', 'Redactar proyectos y noticias del sitio'],
      ['web.entry.publish', 'approve', 'Aprobar, publicar y retirar proyectos y noticias'],
      ['web.submission.read', 'read', 'Ver formularios recibidos en el sitio'],
    ],
  },
  {
    key: 'privacy',
    label: 'Privacidad',
    module: 'M18',
    entries: [
      ['privacy.activity.manage', 'write', 'Administrar actividades de tratamiento'],
      ['privacy.notice.manage', 'write', 'Administrar avisos de privacidad'],
      ['privacy.consent.read', 'read', 'Ver autorizaciones de tratamiento', OWN],
      ['privacy.request.manage', 'write', 'Gestionar solicitudes de titulares'],
      ['privacy.request.respond', 'write', 'Responder solicitudes de titulares'],
      ['privacy.data.export', 'approve', 'Entregar los datos de un titular'],
      ['privacy.data.erase', 'approve', 'Suprimir los datos de un titular'],
      ['privacy.incident.manage', 'write', 'Gestionar incidentes de datos personales'],
      ['privacy.processor.manage', 'write', 'Administrar encargados del tratamiento'],
    ],
  },
  {
    key: 'audit',
    label: 'Auditoría',
    module: 'M19',
    entries: [
      ['audit.event.read', 'read', 'Ver la auditoría'],
      ['audit.event.export', 'restricted', 'Exportar la auditoría'],
      ['audit.security.read', 'read', 'Ver los eventos de seguridad'],
      ['audit.chain.verify', 'read', 'Verificar la cadena de la auditoría'],
    ],
  },
  {
    key: 'ai',
    label: 'Asistente de inteligencia artificial',
    module: 'M20',
    entries: [
      // La IA hereda los permisos de quien la usa (numeral 15.3): este permiso solo abre la puerta.
      ['ai.assist.use', 'read', 'Usar el asistente de inteligencia artificial'],
      ['ai.prompt.manage', 'manage', 'Administrar las instrucciones del asistente'],
      // B47, decisiones 6 y 7: solo el Oficial de datos activa un uso, con su evaluación de impacto.
      ['ai.use_case.manage', 'restricted', 'Activar los usos del asistente'],
      ['ai.request.read', 'restricted', 'Ver el registro de usos del asistente'],
    ],
  },
  {
    key: 'platform',
    label: 'Empresas de la plataforma',
    module: 'M00',
    // B48, decisiones 1 y 2: solo el operador de la plataforma, en la empresa que la opera. Ve la
    // ficha de cada empresa, nunca su contenido.
    entries: [
      ['platform.tenant.read', 'restricted', 'Ver las empresas de la plataforma'],
      ['platform.tenant.manage', 'restricted', 'Dar de alta, cambiar el plan y suspender empresas'],
      ['platform.tenant.delete', 'restricted', 'Pedir y cancelar la eliminación de una empresa'],
    ],
  },
] as const satisfies readonly PermissionGroupDefinition[];
