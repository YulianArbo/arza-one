import {
  HardHat,
  HeartHandshake,
  HeartPulse,
  CalendarDays,
  ChartLine,
  ClipboardList,
  Gavel,
  IdCard,
  ListChecks,
  Scale,
  ShieldAlert,
  TriangleAlert,
  UserCheck,
  Users,
  PersonStanding,
  Wallet,
} from 'lucide-react';

import { companySub, sub, type Submodule } from './submodule-entry';

// Partes del SG-SST (B37): se despliegan al entrar a «Seguridad y salud».
const SST_PATH = '/app/talento-y-sst/sst';
const SST = [
  sub(`${SST_PATH}/incidentes`, 'Incidentes y reportes', TriangleAlert, 'sst.read'),
  sub(`${SST_PATH}/peligros`, 'Matriz de peligros', ShieldAlert, 'sst.read'),
  sub(`${SST_PATH}/plan`, 'Plan anual de trabajo', CalendarDays, 'sst.read'),
  sub(`${SST_PATH}/inspecciones`, 'Inspecciones', ClipboardList, 'sst.read'),
  sub(`${SST_PATH}/salud`, 'Salud y protección', HeartPulse, 'sst.read'),
  sub(`${SST_PATH}/pausas-activas`, 'Pausas activas', PersonStanding, 'sst.break.manage'),
  sub(`${SST_PATH}/comites`, 'Comités', Users, 'sst.committee.read', 'sst.incident.report'),
  sub(`${SST_PATH}/estandares`, 'Estándares mínimos', ListChecks, 'sst.read'),
].map((entry): Submodule => ({ ...entry, within: SST_PATH }));

// Talento humano (B36): las páginas de la segunda parte del módulo, cada una con su permiso.
export const TALENT = [
  companySub(
    '/app/talento-y-sst/colaboradores',
    'Ficha del colaborador',
    IdCard,
    'hr.employee.read',
  ),
  sub(
    '/app/talento-y-sst/ausencias',
    'Permisos y vacaciones',
    CalendarDays,
    'hr.leave.approve',
    'hr.overtime.authorize',
  ),
  sub('/app/talento-y-sst/nomina', 'Novedades de nómina', Wallet, 'hr.payroll_novelty.close'),
  sub(
    '/app/talento-y-sst/desempeno',
    'Desempeño y formación',
    ChartLine,
    'hr.performance.manage',
    'hr.training.manage',
  ),
  sub(
    '/app/talento-y-sst/bienestar-y-formacion',
    'Bienestar y formación',
    HeartHandshake,
    'hr.wellbeing.manage',
    'hr.training.manage',
  ),
  sub('/app/talento-y-sst/disciplinarios', 'Disciplinarios', Scale, 'hr.disciplinary.manage'),
  sub('/app/talento-y-sst/impugnaciones', 'Impugnaciones', Gavel, 'hr.disciplinary.review'),
  sub('/app/talento-y-sst/retiros', 'Retiros', UserCheck, 'hr.offboarding.manage'),
  sub(SST_PATH, 'Seguridad y salud', HardHat, 'sst.read'),
  ...SST,
];
