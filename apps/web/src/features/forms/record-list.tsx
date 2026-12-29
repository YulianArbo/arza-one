'use client';

import { FORM_RECORD_STATUSES, type FormRecordSummary } from '@arza/contracts';
import { Badge, buttonVariants, EmptyState, FactList, SelectField } from '@arza/ui';
import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { formatDateTime } from '../../lib/format/date-time';
import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { FORMS_PATH, RECORD_STATUS_TONES, recordPath } from './labels';
import { useFormRecords, useFormTemplates } from './queries';

// Registros diligenciados (B20): código, formato y versión, estado y quién lo diligenció. Quien
// solo ve lo propio ve los que diligenció; los confidenciales, solo quien debe.

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  ...Object.entries(FORM_RECORD_STATUSES).map(([value, label]) => ({ value, label })),
];

function recordRow(record: FormRecordSummary): HrRow {
  return {
    code: record.code,
    title: record.template.name,
    detail: `Versión ${String(record.template.form_version)}`,
    status: (
      <Badge tone={RECORD_STATUS_TONES[record.status]}>{FORM_RECORD_STATUSES[record.status]}</Badge>
    ),
    mark: record.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Pertenece a', value: record.entity?.label ?? '—' },
            {
              label: 'Diligenció',
              value: `${record.created_by?.name ?? 'ARZA ONE'} · ${formatDateTime(record.created_at)}`,
            },
          ]}
        />
        <RowActions>
          <OpenRecord href={recordPath(record.id)} label="Abrir el registro" />
        </RowActions>
      </>
    ),
  };
}

function Records({ records }: { readonly records: readonly FormRecordSummary[] }): JSX.Element {
  if (records.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="No hay registros"
        description="Diligencie un formato desde la lista de formatos digitales."
      />
    );
  }
  return (
    <HrRows
      label="Registros"
      items={records}
      empty=""
      keyOf={(record) => record.id}
      rowOf={recordRow}
    />
  );
}

function Filters(props: {
  readonly code: string;
  readonly status: string;
  readonly codes: readonly string[];
  readonly onCode: (code: string) => void;
  readonly onStatus: (status: string) => void;
}): JSX.Element {
  const codeOptions = [
    { value: '', label: 'Todos' },
    ...props.codes.map((c) => ({ value: c, label: c })),
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SelectField
        id="registros-formato"
        label="Formato"
        required={false}
        value={props.code}
        options={codeOptions}
        onChange={(event) => {
          props.onCode(event.target.value);
        }}
      />
      <SelectField
        id="registros-estado"
        label="Estado"
        required={false}
        value={props.status}
        options={STATUS_OPTIONS}
        onChange={(event) => {
          props.onStatus(event.target.value);
        }}
      />
    </div>
  );
}

export function RecordList(): JSX.Element {
  const [status, setStatus] = useState('');
  const [code, setCode] = useState('');
  const templates = useFormTemplates().data?.data ?? [];
  const codes = [...new Set(templates.map((t) => t.code))].sort();
  const records = useFormRecords(code === '' ? { status } : { status, templateCode: code });
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Registros diligenciados"
        description="Cada registro conserva la versión del formato con que se creó. Terminado, se descarga su PDF institucional."
      />
      <ListToolbar
        action={
          <Link href={FORMS_PATH} className={buttonVariants({ variant: 'outline' })}>
            <ActionIcon label="Formatos digitales" />
            Formatos digitales
          </Link>
        }
      >
        <Filters code={code} status={status} codes={codes} onCode={setCode} onStatus={setStatus} />
      </ListToolbar>
      <QueryState query={records} loadingLabel="Cargando los registros">
        {(data) => <Records records={data.data} />}
      </QueryState>
    </div>
  );
}
