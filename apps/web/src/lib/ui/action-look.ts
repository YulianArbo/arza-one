import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Ban,
  Bell,
  Calculator,
  CalendarPlus,
  ChartColumn,
  Check,
  CircleAlert,
  CircleQuestionMark,
  Clock,
  Copy,
  DoorOpen,
  Download,
  Eye,
  FilePlus,
  FileText,
  History,
  Layers,
  Link2,
  ListTodo,
  Lock,
  Megaphone,
  Menu,
  MessageSquare,
  Monitor,
  Pause,
  PenLine,
  Pencil,
  Pin,
  PinOff,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type { ActionLook, ActionMotion, ActionTone } from '@arza/ui';

// Ícono, movimiento y color de cada acción según su texto (estilo «Franja», 28/12/2026). Se busca
// primero el texto completo y después el primer verbo. Un verbo nuevo se agrega aquí, no en la
// pantalla.

type Entry = readonly [
  text: string,
  icon: ActionLook['icon'],
  motion: ActionMotion,
  tone?: ActionTone,
];

const VERBS: readonly Entry[] = [
  ['guardar conservar restaurar', Save, 'drop'],
  ['registrar crear nuevo nueva nota agregar añadir invitar', Plus, 'plus'],
  [
    'preparar generar emitir redactar escribir diligenciar expedir convertir desde tabla formatos plantillas registros normograma soportes prueba',
    FileText,
    'draw',
  ],
  ['solicitar pedir proponer presentar impugnar', FilePlus, 'draw'],
  ['agendar programar citar planear', CalendarPlus, 'draw'],
  ['enviar enviarme radicar reenviar entregar', Send, 'fly'],
  ['publicar', Megaphone, 'wag'],
  ['recordar', Bell, 'wag'],
  ['subir cargar adjuntar reemplazar elegir importar escoger', Upload, 'up'],
  ['aprobar aceptar', Check, 'draw', 'approve'],
  [
    'confirmar confirmo validar verificar marcar certificar autorizar calificar resolver completar leí listo usar contener liberar legalizar decidir clasificar reclasificar dar la ya sí copiados asistiré',
    Check,
    'draw',
  ],
  ['firmar', PenLine, 'draw'],
  [
    'hacer iniciar empezar reanudar tomar activar avanzar pasar inscribirme continuar reactivar desbloquear',
    Play,
    'go',
  ],
  [
    'siguiente mover asignar delegar reasignar escalar tramitar atender prospección diagnóstico propuesta negociación ganada perdida pendiente en terminado ir',
    ArrowRight,
    'go',
  ],
  ['ver vista abrir mostrar consultar', Eye, 'blink'],
  ['buscar preguntar analizar evaluar revisar investigar precargar', Search, 'look'],
  ['descargar exportar pdf copia certificado informe', Download, 'down'],
  ['historial', History, 'back'],
  ['imprimir', Printer, 'down'],
  ['copiar', Copy, 'drop'],
  ['calcular', Calculator, 'wag'],
  ['editar cambiar corregir actualizar configurar ajustar caracterizar', Pencil, 'wag'],
  ['devolver volver reabrir anterior', Undo2, 'back'],
  ['vincular compartir fusionar', Link2, 'draw'],
  ['ampliar aplazar prorrogar pausar poner vencidas', Clock, 'spin'],
  [
    'suspender anular revocar retirar inactivar bloquear desactivar apagar declarar ocultar dejar',
    Ban,
    'back',
    'reject',
  ],
  ['comentar responder reportar sugerir borrador resumir', MessageSquare, 'wag'],
  ['rechazar descartar', X, 'draw', 'reject'],
  ['cancelar', X, 'draw'],
  ['eliminar quitar borrar suprimir', Trash2, 'wag', 'reject'],
  ['cerrar terminar cerradas archivar', Lock, 'drop'],
  ['abiertas', ListTodo, 'draw'],
  ['tablero', ChartColumn, 'draw'],
  ['cuadro indicadores', Activity, 'draw'],
  ['todos sin', Layers, 'drop'],
  ['preferencias', Settings, 'spin'],
  ['asistentes', Users, 'draw'],
  ['bajar', ArrowDown, 'down'],
];

/** Textos completos que se apartan de su verbo. */
const TEXTS: readonly Entry[] = [
  ['Marcar perdida', X, 'draw', 'reject'],
  ['Marcar ganada', Check, 'draw', 'approve'],
  ['Marcar en riesgo', CircleAlert, 'wag'],
  ['No estoy de acuerdo: rechazar', X, 'draw', 'reject'],
  ['La descarto', X, 'draw'],
  ['Confirmar el rechazo', X, 'draw', 'reject'],
  ['Poner de primera', Pin, 'drop'],
  ['Quitar de primera', PinOff, 'back'],
  ['Dar de baja', Ban, 'back', 'reject'],
  ['Pedir la eliminación', Trash2, 'wag', 'reject'],
  ['Pedir eliminación', Trash2, 'wag', 'reject'],
  ['Volver a eliminar', Trash2, 'wag', 'reject'],
  ['Cancelar la eliminación', Undo2, 'back'],
  ['Cancelar eliminación', Undo2, 'back'],
  ['Actualizar', RefreshCw, 'spin'],
  ['Suspender la empresa', Pause, 'drop', 'reject'],
  ['Suspender', Pause, 'drop', 'reject'],
  ['Pausar', Pause, 'drop'],
  ['Terminar pausa', Check, 'draw'],
  ['Vincular colaborador', Check, 'draw'],
  ['Agendar', CalendarPlus, 'draw'],
  ['Según el sistema', Monitor, 'drop'],
  ['Abrir menú', Menu, 'draw'],
  ['Ayuda', CircleQuestionMark, 'wag'],
  ['Avisos', Bell, 'wag'],
  ['Menú del usuario', UserRound, 'drop'],
  ['Mi perfil', UserRound, 'drop'],
  ['Cerrar', X, 'draw'],
  ['Contraer menú', Menu, 'draw'],
  ['Expandir menú', Menu, 'draw'],
  ['Comunicado anterior', Undo2, 'back'],
  ['Comunicado siguiente', ArrowRight, 'go'],
  ['Ingreso plataforma', DoorOpen, 'go'],
  ['Portal de clientes', Users, 'draw'],
  ['Abrir el asistente', Sparkles, 'draw'],
  ['Cerrar el asistente', X, 'draw'],
  ['Buscar en todo…', Search, 'look'],
  ['Certificar', Check, 'draw'],
  ['Certificado de evidencias', Download, 'down'],
  ['Cerrar sesión', DoorOpen, 'go'],
  ['Enviar a firma', Send, 'fly'],
  ['Iniciar sesión', ArrowRight, 'go'],
  ['Abrir proceso', FilePlus, 'draw'],
  ['Abrir investigación', FilePlus, 'draw'],
  ['Archivar', Lock, 'drop'],
  ['PDF', Download, 'down'],
  ['Aprobar o archivar', Check, 'draw'],
  ['Reiniciar el segundo factor', RefreshCw, 'spin'],
  ['Generar códigos nuevos', RefreshCw, 'spin'],
  ['Sí, suprimir los datos', Trash2, 'wag', 'reject'],
  ['Cargar valor', Upload, 'up'],
  ['Sí, ganada', Check, 'draw', 'approve'],
];

function lookOf([, icon, motion, tone = 'module']: Entry): ActionLook {
  return { icon, motion, tone };
}

function normal(text: string): string {
  return text.trim().toLocaleLowerCase('es-CO');
}

const BY_VERB: ReadonlyMap<string, ActionLook> = new Map(
  VERBS.flatMap((entry) => entry[0].split(' ').map((verb) => [verb, lookOf(entry)] as const)),
);
const BY_TEXT: ReadonlyMap<string, ActionLook> = new Map(
  TEXTS.map((entry) => [normal(entry[0]), lookOf(entry)] as const),
);

/** Subir un renglón en una lista no es subir un archivo. */
const MOVE_UP: ActionLook = { icon: ArrowUp, motion: 'up', tone: 'module' };
const UNKNOWN: ActionLook = { icon: ArrowRight, motion: 'go', tone: 'module' };

function byVerb(text: string): ActionLook | undefined {
  return BY_VERB.get(text.split(/[\s,:]+/u)[0] ?? '');
}

/** Cómo se ve una acción. En «Sí, eliminar» manda el verbo que sigue; sin verbo conocido, avanzar. */
export function lookForAction(label: string): ActionLook {
  const text = normal(label);
  if (text.startsWith('subir campo')) return MOVE_UP;
  const confirmed = /^sí,\s*(.+)$/u.exec(text)?.[1];
  return (
    BY_TEXT.get(text) ??
    (confirmed === undefined ? undefined : byVerb(confirmed)) ??
    byVerb(text) ??
    UNKNOWN
  );
}
