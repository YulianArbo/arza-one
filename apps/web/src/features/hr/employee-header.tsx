'use client';

import {
  CONTRACT_TYPES,
  EMPLOYEE_STATUS,
  fileExpiry,
  type EmployeeDetail,
  type FileEntry,
  type FileItemStatus,
} from '@arza/contracts';
import { Badge, ChangeMark, FactList, ProgressStrips, type StripState } from '@arza/ui';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate } from '../../lib/format/date-time';
import { bogotaToday } from '../crm/labels';
import { useEmployeePhoto } from './employee-photo';
import { EMPLOYEE_TONE } from './hr-block';
import { ChangeSite, siteText } from './employee-site';

// Encabezado de la ficha del colaborador (28/12/2026): el campo del color del módulo con la foto, los
// datos de la vinculación y el expediente en franjas. Todo sale de la respuesta de la ficha: el
// encabezado no pide nada más.

const STRIP: Readonly<Record<FileItemStatus, StripState>> = {
  received: 'done',
  in_review: 'review',
  not_applicable: 'skipped',
  pending: 'empty',
};

/** «1 por vencer», «2 vencidos», de todos los soportes del expediente. */
function expiryTexts(file: readonly FileEntry[]): readonly string[] {
  const today = bogotaToday();
  const count = (state: 'soon' | 'expired') =>
    file.filter((entry) => fileExpiry(entry.expires_on, today) === state).length;
  const soon = count('soon');
  const expired = count('expired');
  return [
    ...(soon === 0 ? [] : [`${String(soon)} por vencer`]),
    ...(expired === 0 ? [] : [`${String(expired)} ${expired === 1 ? 'vencido' : 'vencidos'}`]),
  ];
}

function plural(count: number, one: string, many: string): readonly string[] {
  return count === 0 ? [] : [`${String(count)} ${count === 1 ? one : many}`];
}

/** Los 19 ítems numerados de RE-GTH-002; los del cargo y el complementario se dicen aparte. */
function fileSummary(file: readonly FileEntry[]) {
  const numbered = file
    .filter((entry) => entry.number !== null)
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
  const count = (status: FileItemStatus) =>
    numbered.filter((entry) => entry.status === status).length;
  const position = file.filter((entry) => entry.section === 'position');
  const received = position.filter((entry) => entry.status === 'received').length;
  return {
    strips: numbered.map((entry) => STRIP[entry.status]),
    total: `${String(count('received'))} de ${String(numbered.length)}`,
    counts: [
      ...plural(count('received'), 'recibido', 'recibidos'),
      ...plural(count('in_review'), 'por revisar', 'por revisar'),
      ...plural(count('pending'), 'pendiente', 'pendientes'),
      ...plural(count('not_applicable'), 'no aplica', 'no aplican'),
      ...(position.length === 0
        ? []
        : [`soportes del cargo: ${String(received)} de ${String(position.length)}`]),
      ...expiryTexts(file),
    ].join(' · '),
  };
}

const FILE_CARD = 'flex w-full flex-col gap-3 rounded-xl border bg-card p-4 text-left sm:p-6';

/** El expediente en franjas; tocarlo abre la pestaña Documentos, si la hay. */
function FileProgress(props: {
  readonly file: readonly FileEntry[];
  readonly onOpen: (() => void) | null;
}): JSX.Element {
  const { strips, total, counts } = fileSummary(props.file);
  const content = (
    <>
      <span className="flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold">Historia laboral (RE-GTH-002)</span>{' '}
        <span className="text-card-title font-semibold tabular-nums">{total}</span>
      </span>{' '}
      <ChangeMark value={strips.join()} className="w-full overflow-hidden rounded-sm">
        <ProgressStrips label={`${total} ítems recibidos`} strips={strips} />
      </ChangeMark>{' '}
      <span className="text-[0.8125rem] text-muted-foreground">{counts}</span>
    </>
  );
  if (props.onOpen === null) return <div className={FILE_CARD}>{content}</div>;
  return (
    <button
      type="button"
      onClick={props.onOpen}
      className={`${FILE_CARD} transition-colors duration-200 hover:border-(--module)`}
    >
      {content}
    </button>
  );
}

function EmploymentFacts(props: {
  readonly record: EmployeeDetail;
  readonly canManage: boolean;
}): JSX.Element {
  const { record, canManage } = props;
  const { employee } = record;
  return (
    <div className="flex flex-col gap-5 rounded-xl border bg-card p-4 sm:p-6">
      <FactList
        marks
        facts={[
          { label: 'Documento', value: record.document },
          { label: 'Área', value: record.area },
          { label: 'Fecha de ingreso', value: formatDate(employee.hire_date) },
          { label: 'Tipo de contrato', value: CONTRACT_TYPES[employee.contract_type] },
          ...(record.email === null ? [] : [{ label: 'Correo de trabajo', value: record.email }]),
          { label: 'Sede de trabajo', value: siteText(employee) },
        ]}
      />
      {canManage && employee.status !== 'terminated' ? <ChangeSite employee={employee} /> : null}
    </div>
  );
}

export function EmployeeHeader(props: {
  readonly record: EmployeeDetail;
  readonly canManage: boolean;
  /** Abre Documentos; null para quien solo ve su propia ficha, que no tiene pestañas. */
  readonly onOpenFile: (() => void) | null;
}): JSX.Element {
  const { record, canManage, onOpenFile } = props;
  const { employee } = record;
  const photo = useEmployeePhoto({ employee, editable: canManage });
  return (
    <>
      <PageHeader
        title={employee.name}
        description={employee.position.name}
        status={
          <Badge tone={EMPLOYEE_TONE[employee.status]}>{EMPLOYEE_STATUS[employee.status]}</Badge>
        }
        media={photo.media}
        mediaActions={photo.actions}
      >
        {photo.notes}
      </PageHeader>
      <EmploymentFacts record={record} canManage={canManage} />
      {record.file === null || record.file_result === null ? null : (
        <FileProgress file={record.file} onOpen={onOpenFile} />
      )}
    </>
  );
}
