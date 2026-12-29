'use client';

import {
  employeeDetailResponseSchema,
  RECORD_SECTIONS,
  type EmployeeDetail,
  type EmployeeStatus,
  type RecordSection,
} from '@arza/contracts';
import { ForbiddenState, SectionTabs, type SectionTab } from '@arza/ui';
import { useState, type JSX } from 'react';

import { QueryState } from '../administration/query-state';
import { usePermissions, type PermissionView } from '../session/permissions';
import { EmployeeSstSummary } from '../sst/employee-sst-summary';
import { EmployeeAmendments } from './employee-amendments';
import { EmployeeCertificates } from './employee-certificates';
import { EmployeeChanges } from './employee-changes';
import { OnboardingSection } from './employee-checklists';
import { EmployeeContract } from './employee-contract';
import { EmployeeFileSection } from './employee-file';
import { EmployeeHeader } from './employee-header';
import { EmployeePositions } from './employee-positions';
import { useHrQuery } from './hr-queries';
import { AccessLogTab } from './record-access-log';
import { PersonalTab } from './record-personal';
import { ReferencesTab } from './record-references';
import { SocialSecurityTab } from './record-social';
import { ExperienceTab, StudiesTab } from './record-studies';

// Ficha del colaborador (B52): encabezado y pestañas. Cada pestaña pide sus datos al abrirse, así
// la API revisa el permiso y deja la consulta registrada.

const DOCUMENTS_TAB = 'documentos';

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

function Pending({ record }: { readonly record: EmployeeDetail }): JSX.Element | null {
  if (record.pending_sections.length === 0) return null;
  return (
    <p role="status" className="rounded-xl border bg-card p-4 text-[0.8125rem]">
      Falta diligenciar:{' '}
      {record.pending_sections.map((section) => RECORD_SECTIONS[section]).join(', ')}. Puede guardar
      cada pestaña y continuar después.
    </p>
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
        <p className="text-muted-foreground">No hay un contrato registrado.</p>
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
        <p role="note" className={NOTICE}>
          La historia laboral solo la ve quien tiene ese permiso.
        </p>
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

const NOTICE = 'rounded-xl border bg-card p-4';

function HealthContent({ record, access }: TabContext): JSX.Element {
  const { id, status } = record.employee;
  return (
    <div className="flex flex-col gap-8">
      {access.canAll('sst.medical.read') ? (
        <p className={NOTICE}>
          Solo el concepto de aptitud. Nunca pida ni suba la historia clínica (Resolución 1843 de
          2025, artículo 30).
        </p>
      ) : (
        <p role="note" className={NOTICE}>
          <strong>Información restringida.</strong> El concepto médico es un dato sensible (Ley 1581
          de 2012, artículo 5): solo lo ve el responsable de Seguridad y Salud en el Trabajo.
        </p>
      )}
      {status === 'active' ? (
        <EmployeeSstSummary employeeId={id} />
      ) : (
        <p className="text-muted-foreground">
          El resumen de salud está disponible cuando la persona queda vinculada.
        </p>
      )}
    </div>
  );
}

/** Un contenido restringido ni siquiera se pide sin el permiso. */
function restricted(access: PermissionView, content: () => JSX.Element) {
  return () => (access.canAll('hr.file.read') ? content() : <ForbiddenState />);
}

function sectionTabs(context: TabContext): readonly SectionTab[] {
  const { record, canManage } = context;
  const section = { employeeId: record.employee.id, editable: canManage };
  // Lo que falta sale de la ficha, ya recibida: contar no pide ninguna otra sección.
  const pending = (key: RecordSection) =>
    canManage && record.pending_sections.includes(key) ? 1 : 0;
  return [
    {
      id: 'personales',
      label: 'Datos personales',
      pending: pending('personal'),
      content: () => <PersonalContent {...context} />,
    },
    {
      id: 'estudios',
      label: 'Estudios y cursos',
      pending: pending('studies'),
      content: () => <StudiesTab {...section} />,
    },
    {
      id: 'experiencia',
      label: 'Experiencia',
      pending: pending('experience'),
      content: () => <ExperienceTab {...section} />,
    },
    {
      id: 'referencias',
      label: 'Referencias',
      pending: pending('references'),
      content: restricted(context.access, () => <ReferencesTab {...section} />),
    },
    {
      id: 'seguridad-social',
      label: 'Seguridad social',
      pending: pending('social_security'),
      content: () => <SocialSecurityTab {...section} hireDate={record.employee.hire_date} />,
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
    {
      id: DOCUMENTS_TAB,
      label: 'Documentos',
      pending: context.record.file_result?.missing,
      content: detail('documents', DocumentsContent),
    },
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
  const [tab, setTab] = useState('personales');
  const openFile = (): void => {
    setTab(DOCUMENTS_TAB);
    // El foco pasa a la pestaña: se ve qué se abrió y el teclado sigue desde ahí.
    document.getElementById(`pestana-${DOCUMENTS_TAB}`)?.focus();
  };
  return (
    // El plano azul noche se retira una vez, al abrir la ficha; al actualizar los datos no se repite.
    <div data-entering="module" className="flex flex-col gap-5">
      <EmployeeHeader record={record} canManage={canManage} onOpenFile={own ? null : openFile} />
      {canManage ? <Pending record={record} /> : null}
      {own ? (
        <>
          <ContractContent {...context} />
          <OnboardingSection record={record} allowed={false} />
        </>
      ) : (
        <SectionTabs
          label="Secciones de la ficha"
          tabs={tabsOf(context)}
          selected={tab}
          onSelect={setTab}
        />
      )}
    </div>
  );
}
