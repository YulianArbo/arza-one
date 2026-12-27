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

// Historia laboral de la ficha según el formato RE-GTH-002 (B51, E3): el resultado de la
// verificación, los ítems por sección y, para Talento Humano, adjuntar, revisar, marcar el estado,
// ver el historial de versiones y retirar un soporte.

export interface FileRights {
  readonly manage: boolean;
  readonly withdraw: boolean;
}

function ResultSummary({ result }: { readonly result: FileResult }): JSX.Element {
  const verified =
    result.verified_by === null || result.verified_on === null
      ? 'Sin verificación registrada.'
      : `Última verificación: ${result.verified_by.name}, ${formatDate(result.verified_on)}.`;
  return (
    <div role="status" className="space-y-1 rounded-md border p-3">
      <p className="font-semibold">
        {result.conforming
          ? `Conforme: ${String(result.received)} recibidos y ${String(result.not_applicable)} no aplican, de ${String(result.total)}.`
          : `No conforme: faltan ${String(result.missing)} de ${String(result.total)} ítems.`}
      </p>
      <p className="text-sm">{verified}</p>
    </div>
  );
}

function Expiry({ entry }: { readonly entry: FileEntry }): JSX.Element | null {
  if (entry.expires_on === null) return null;
  const state = fileExpiry(entry.expires_on, bogotaToday());
  return (
    <span className={state === null ? undefined : 'font-semibold text-destructive'}>
      {state === null ? ' · Vence el ' : ` · ${FILE_EXPIRY[state]}: `}
      {formatDate(entry.expires_on)}
    </span>
  );
}

function EntryDetails({ entry }: { readonly entry: FileEntry }): JSX.Element {
  const source = entry.default_source === null ? null : FILE_DEFAULT_SOURCES[entry.default_source];
  return (
    <>
      <p>
        <strong>
          {entry.number === null ? null : `${String(entry.number)}. `}
          {entry.label}
        </strong>{' '}
        · {FILE_ITEM_STATUS[entry.status]}
        <Expiry entry={entry} />
      </p>
      {entry.note === null ? null : (
        <p className="text-sm">
          {source ?? 'Observación'}: {entry.note}
        </p>
      )}
      {entry.rejection_reason === null ? null : (
        <p className="text-sm text-destructive">Rechazado: {entry.rejection_reason}</p>
      )}
    </>
  );
}

function EntryRow(props: {
  readonly employeeId: string;
  readonly entry: FileEntry;
  readonly rights: FileRights;
}): JSX.Element {
  const { employeeId, entry, rights } = props;
  const editable = rights.manage && entry.editable;
  return (
    <li className="space-y-2 p-3">
      <EntryDetails entry={entry} />
      <div className="flex flex-wrap gap-2">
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
      </div>
    </li>
  );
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
  return (
    <section aria-labelledby="file-title" className="space-y-4">
      <h2 id="file-title" className="text-lg font-semibold">
        Historia laboral (RE-GTH-002)
      </h2>
      {result === null ? null : <ResultSummary result={result} />}
      {sectionsOf(file).map(([section, entries]) => (
        <div key={section} className="space-y-2">
          <h3 className="font-semibold">{FILE_SECTIONS[section]}</h3>
          <ul className="divide-y rounded-md border">
            {entries.map((entry) => (
              <EntryRow
                key={entry.item}
                employeeId={props.record.employee.id}
                entry={entry}
                rights={props.rights}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
