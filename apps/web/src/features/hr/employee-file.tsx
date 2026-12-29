'use client';

import {
  FILE_DEFAULT_SOURCES,
  FILE_EXPIRY,
  FILE_ITEM_STATUS,
  fileExpiry,
  FILE_SECTIONS,
  type EmployeeDetail,
  type FileEntry,
  type FileResult,
  type FileSection,
} from '@arza/contracts';
import { Badge, ExpandableGroup } from '@arza/ui';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { bogotaToday } from '../crm/labels';
import {
  AttachSupport,
  EditFileStatus,
  OpenCurrentSupport,
  ReviewSupport,
  WithdrawSupport,
} from './employee-file-actions';
import { SupportHistory } from './employee-file-history';
import { HrBlock, HrRows, RowActions, type HrRow } from './hr-block';

// Historia laboral de la ficha según el formato RE-GTH-002 (B51, E3): el resultado de la
// verificación, los ítems por sección y, para Talento Humano, adjuntar, revisar, marcar el estado,
// ver el historial de versiones y retirar un soporte.

export interface FileRights {
  readonly manage: boolean;
  readonly withdraw: boolean;
}

function verifiedText(result: FileResult): string {
  return result.verified_by === null || result.verified_on === null
    ? 'Sin verificación registrada.'
    : `Última verificación: ${result.verified_by.name}, ${formatDate(result.verified_on)}.`;
}

function ResultSummary({ result }: { readonly result: FileResult }): JSX.Element {
  return (
    <div role="status" className="flex flex-col gap-1 rounded-xl border bg-card p-4">
      <p className="font-semibold">
        {result.conforming
          ? `Conforme: ${String(result.received)} recibidos y ${String(result.not_applicable)} no aplican, de ${String(result.total)}.`
          : `No conforme: faltan ${String(result.missing)} de ${String(result.total)} ítems.`}
      </p>
      <p className="text-[0.8125rem] text-muted-foreground">{verifiedText(result)}</p>
    </div>
  );
}

const STATUS_TONE = {
  received: 'success',
  in_review: 'info',
  pending: 'warning',
  not_applicable: 'neutral',
} as const;

function Expiry({ entry }: { readonly entry: FileEntry }): JSX.Element | null {
  if (entry.expires_on === null) return null;
  const state = fileExpiry(entry.expires_on, bogotaToday());
  return (
    <span className={state === null ? undefined : 'font-semibold text-destructive'}>
      {state === null ? 'Vence el ' : `${FILE_EXPIRY[state]}: `}
      {formatDate(entry.expires_on)}
    </span>
  );
}

function EntryNotes({ entry }: { readonly entry: FileEntry }): JSX.Element {
  const source = entry.default_source === null ? null : FILE_DEFAULT_SOURCES[entry.default_source];
  return (
    <>
      {entry.note === null ? null : (
        <p>
          {source ?? 'Observación'}: {entry.note}
        </p>
      )}
      {entry.rejection_reason === null ? null : (
        <p className="text-destructive">Rechazado: {entry.rejection_reason}</p>
      )}
    </>
  );
}

interface EntryProps {
  readonly employeeId: string;
  readonly entry: FileEntry;
  readonly rights: FileRights;
}

/** La nota del ítem y sus acciones; la que sigue (revisar o adjuntar) es la principal. */
function EntryContent({ employeeId, entry, rights }: EntryProps): JSX.Element {
  const editable = rights.manage && entry.editable;
  return (
    <>
      <EntryNotes entry={entry} />
      <RowActions>
        <OpenCurrentSupport employeeId={employeeId} entry={entry} />
        <ReviewSupport employeeId={employeeId} entry={entry} allowed={rights.manage} />
        <AttachSupport employeeId={employeeId} entry={entry} allowed={editable} />
        <EditFileStatus employeeId={employeeId} entry={entry} allowed={editable} />
        <SupportHistory employeeId={employeeId} entry={entry} />
        <WithdrawSupport
          employeeId={employeeId}
          entry={entry}
          allowed={rights.withdraw && entry.editable && entry.has_support}
        />
      </RowActions>
    </>
  );
}

function entryRow({ employeeId, entry, rights }: EntryProps): HrRow {
  return {
    code: entry.number,
    title: entry.label,
    detail: entry.expires_on === null ? null : <Expiry entry={entry} />,
    status: <Badge tone={STATUS_TONE[entry.status]}>{FILE_ITEM_STATUS[entry.status]}</Badge>,
    mark: `${entry.status}:${String(entry.version)}`,
    content: <EntryContent {...{ employeeId, entry, rights }} />,
  };
}

function sectionsOf(entries: readonly FileEntry[]): [FileSection, FileEntry[]][] {
  const groups = new Map<FileSection, FileEntry[]>();
  for (const entry of entries) {
    groups.set(entry.section, [...(groups.get(entry.section) ?? []), entry]);
  }
  return [...groups.entries()];
}

export function EmployeeFileSection(props: {
  readonly record: EmployeeDetail;
  readonly rights: FileRights;
}): JSX.Element | null {
  const { file, file_result: result } = props.record;
  if (file === null) return null;
  const employeeId = props.record.employee.id;
  return (
    <HrBlock id="file" title="Historia laboral (RE-GTH-002)">
      {result === null ? null : <ResultSummary result={result} />}
      <ExpandableGroup>
        {sectionsOf(file).map(([section, entries]) => (
          <div key={section} className="flex flex-col gap-3">
            <h3 className="text-base font-semibold">{FILE_SECTIONS[section]}</h3>
            <HrRows
              label={FILE_SECTIONS[section]}
              items={entries}
              empty="Sin ítems."
              keyOf={(entry) => entry.item}
              rowOf={(entry) => entryRow({ employeeId, entry, rights: props.rights })}
            />
          </div>
        ))}
      </ExpandableGroup>
    </HrBlock>
  );
}
