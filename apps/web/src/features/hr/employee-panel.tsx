'use client';

import {
  CONTRACT_TYPES,
  employeeDetailResponseSchema,
  EMPLOYEE_STATUS,
  fileExpiry,
  RECORD_SECTIONS,
  type EmployeeDetail,
  type EmployeeStatus,
} from '@arza/contracts';
import { ForbiddenState, SectionTabs, type SectionTab } from '@arza/ui';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { usePermissions, type PermissionView } from '../session/permissions';
import { EmployeeSstSummary } from '../sst/employee-sst-summary';
import { EmployeeAmendments } from './employee-amendments';
import { EmployeeCertificates } from './employee-certificates';
import { EmployeeChanges } from './employee-changes';
import { OnboardingSection } from './employee-checklists';
import { EmployeeContract } from './employee-contract';
import { EmployeeFileSection } from './employee-file';
import { EmployeePhoto } from './employee-photo';
import { EmployeePositions } from './employee-positions';
import { EmployeeSite } from './employee-site';
import { useHrQuery } from './hr-queries';
import { AccessLogTab } from './record-access-log';
import { PersonalTab } from './record-personal';
import { ReferencesTab } from './record-references';
import { Facts } from './record-section';
import { SocialSecurityTab } from './record-social';
import { ExperienceTab, StudiesTab } from './record-studies';

// Ficha del colaborador (B52): encabezado y pestañas. Cada pestaña pide sus datos al abrirse, así
// la API revisa el permiso y deja la consulta registrada.

/** Fichas que reciben certificado laboral: las activas y, en pasado, las retiradas (B51, E5.1). */
const CERTIFIED: ReadonlySet<EmployeeStatus> = new Set(['active', 'terminated']);

export function EmployeePanel({ id }: { readonly id: string }): JSX.Element {
  const query = useHrQuery(`/v1/hr/employees/${id}`, employeeDetailResponseSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando ficha laboral">
      {(record) => <Record record={record} />}
    </QueryState>
  );
}

/** «12 recibidos de 19 · 7 por completar · 1 por vencer». */
function fileText({ file, file_result: result }: EmployeeDetail): string | null {
  if (file === null || result === null) return null;
  const today = bogotaToday();
  const count = (state: 'soon' | 'expired') =>
    file.filter((entry) => fileExpiry(entry.expires_on, today) === state).length;
  const alerts = [
    result.missing === 0 ? null : `${String(result.missing)} por completar`,
    count('soon') === 0 ? null : `${String(count('soon'))} por vencer`,
    count('expired') === 0 ? null : `${String(count('expired'))} vencidos`,
  ].filter((part) => part !== null);
  return [`${String(result.received)} recibidos de ${String(result.total)}`, ...alerts].join(' · ');
}

function Pending({ record }: { readonly record: EmployeeDetail }): JSX.Element | null {
  if (record.pending_sections.length === 0) return null;
  return (
    <p role="status" className="rounded-md border p-3">
      Falta diligenciar:{' '}
      {record.pending_sections.map((section) => RECORD_SECTIONS[section]).join(', ')}. Puede guardar
      cada pestaña y continuar después.
    </p>
  );
}

function RecordHeader(props: {
  readonly record: EmployeeDetail;
  readonly canManage: boolean;
}): JSX.Element {
  const { record, canManage } = props;
  const { employee } = record;
  const file = fileText(record);
  return (
    <>
      <PageHeader
        title={employee.name}
        description={`${employee.position.name} · ${EMPLOYEE_STATUS[employee.status]}`}
      />
      <EmployeePhoto employee={employee} editable={canManage} />
      <Facts
        rows={[
          ['Documento', record.document],
          ['Área', record.area],
          ['Fecha de ingreso', formatDate(employee.hire_date)],
          ['Tipo de contrato', CONTRACT_TYPES[employee.contract_type]],
          ...(record.email === null ? [] : [['Correo de trabajo', record.email] as const]),
          ...(file === null ? [] : [['Historia laboral (RE-GTH-002)', file] as const]),
        ]}
      />
      <EmployeeSite employee={employee} editable={canManage && employee.status !== 'terminated'} />
    </>
  );
}

/** Los datos de la pestaña se piden de nuevo para que su consulta quede registrada. */
function DetailTab(props: {
  readonly id: string;
  readonly view: 'contract' | 'documents';
  readonly children: (record: EmployeeDetail) => JSX.Element;
}): JSX.Element {
  const path = `/v1/hr/employees/${props.id}?view=${props.view}`;
  const query = useHrQuery(path, employeeDetailResponseSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando la sección">
      {(record) => props.children(record)}
    </QueryState>
  );
}

interface TabContext {
  readonly record: EmployeeDetail;
  readonly access: PermissionView;
  readonly canManage: boolean;
}

function ContractContent({ record, access, canManage }: TabContext): JSX.Element {
  const { employee, contract } = record;
  return (
    <div className="flex flex-col gap-8">
      {contract === null ? (
        <p>No hay un contrato registrado.</p>
      ) : (
        <EmployeeContract record={record} contract={contract} />
      )}
      {contract === null || employee.status === 'pending' ? null : (
        <EmployeeAmendments record={record} />
      )}
      {employee.status === 'pending' ? null : <EmployeePositions record={record} />}
      {canManage && access.canAll('hr.file.read') && CERTIFIED.has(employee.status) ? (
        <EmployeeCertificates employeeId={employee.id} retired={employee.status === 'terminated'} />
      ) : null}
    </div>
  );
}

function DocumentsContent({ record, access, canManage }: TabContext): JSX.Element {
  const seesFile = access.canAll('hr.file.read');
  return (
    <div className="flex flex-col gap-8">
      {seesFile ? (
        <EmployeeFileSection
          record={record}
          rights={{ manage: canManage, withdraw: access.canAll('hr.file.withdraw') }}
        />
      ) : (
        <p role="note">La historia laboral solo la ve quien tiene ese permiso.</p>
      )}
      <OnboardingSection record={record} allowed={canManage} />
    </div>
  );
}

function PersonalContent({ record, access, canManage }: TabContext): JSX.Element {
  const { id, status } = record.employee;
  return (
    <div className="flex flex-col gap-8">
      <PersonalTab employeeId={id} editable={canManage} />
      {canManage && access.canAll('hr.file.read') && status === 'active' ? (
        <EmployeeChanges employeeId={id} />
      ) : null}
    </div>
  );
}

function HealthContent({ record, access }: TabContext): JSX.Element {
  const { id, status } = record.employee;
  return (
    <div className="flex flex-col gap-4">
      {access.canAll('sst.medical.read') ? (
        <p>
          Solo el concepto de aptitud. Nunca pida ni suba la historia clínica (Resolución 1843 de
          2025, artículo 30).
        </p>
      ) : (
        <p role="note">
          <strong>Información restringida.</strong> El concepto médico es un dato sensible (Ley 1581
          de 2012, artículo 5): solo lo ve el responsable de Seguridad y Salud en el Trabajo.
        </p>
      )}
      {status === 'active' ? (
        <EmployeeSstSummary employeeId={id} />
      ) : (
        <p>El resumen de salud está disponible cuando la persona queda vinculada.</p>
      )}
    </div>
  );
}

/** Un contenido restringido ni siquiera se pide sin el permiso. */
function restricted(access: PermissionView, content: () => JSX.Element) {
  return () => (access.canAll('hr.file.read') ? content() : <ForbiddenState />);
}

function sectionTabs(context: TabContext): readonly SectionTab[] {
  const section = { employeeId: context.record.employee.id, editable: context.canManage };
  return [
    {
      id: 'personales',
      label: 'Datos personales',
      content: () => <PersonalContent {...context} />,
    },
    { id: 'estudios', label: 'Estudios y cursos', content: () => <StudiesTab {...section} /> },
    { id: 'experiencia', label: 'Experiencia', content: () => <ExperienceTab {...section} /> },
    {
      id: 'referencias',
      label: 'Referencias',
      content: restricted(context.access, () => <ReferencesTab {...section} />),
    },
    {
      id: 'seguridad-social',
      label: 'Seguridad social',
      content: () => <SocialSecurityTab {...section} />,
    },
  ];
}

function tabsOf(context: TabContext): readonly SectionTab[] {
  const { id } = context.record.employee;
  const detail = (view: 'contract' | 'documents', Content: typeof ContractContent) => () => (
    <DetailTab key={view} id={id} view={view}>
      {(record) => <Content {...context} record={record} />}
    </DetailTab>
  );
  return [
    ...sectionTabs(context),
    { id: 'contrato', label: 'Contrato y otrosíes', content: detail('contract', ContractContent) },
    { id: 'salud', label: 'Salud', content: () => <HealthContent {...context} /> },
    { id: 'documentos', label: 'Documentos', content: detail('documents', DocumentsContent) },
    {
      id: 'consultas',
      label: 'Registro de consultas',
      content: restricted(context.access, () => <AccessLogTab employeeId={id} />),
    },
  ];
}

function Record({ record }: { readonly record: EmployeeDetail }): JSX.Element {
  const access = usePermissions();
  const canManage = access.can('hr.employee.manage');
  const context = { record, access, canManage };
  // Cada persona ve su propio contrato; sus demás datos los consulta en Mi perfil.
  const own = !access.canAll('hr.employee.read');
  return (
    <div className="flex flex-col gap-8">
      <RecordHeader record={record} canManage={canManage} />
      {canManage ? <Pending record={record} /> : null}
      {own ? (
        <>
          <ContractContent {...context} />
          <OnboardingSection record={record} allowed={false} />
        </>
      ) : (
        <SectionTabs label="Secciones de la ficha" tabs={tabsOf(context)} />
      )}
    </div>
  );
}
