'use client';

import { PRIVACY_INCIDENT_STATUSES, type PrivacyIncidentSummary } from '@arza/contracts';
import { Badge, EmptyState, FactList, SelectField } from '@arza/ui';
import Link from 'next/link';
import { useState, type JSX, type ReactNode } from 'react';

import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { optionsOf } from '../projects/form-bits';
import { ReportExport } from '../reports/report-export';
import { IncidentForm } from './incident-form';
import { B42_PATHS, INCIDENT_STATUS_TONES } from './request-labels';
import { usePrivacyIncidents } from './request-queries';

// Privacidad › Incidentes (B42; numeral 15.7): los incidentes con datos personales, su fecha límite
// para reportarlos a la SIC y el registro en CSV.

const STATUS_OPTIONS = [{ value: '', label: 'Todos' }, ...optionsOf(PRIVACY_INCIDENT_STATUSES)];
const HEADERS = ['Código', 'Incidente', 'Detectado', 'Afectados', 'Reporte a la SIC', 'Estado'];

function SicCell({ incident }: { readonly incident: PrivacyIncidentSummary }): JSX.Element {
  if (incident.reported_on !== null)
    return <span>Reportado el {formatDate(incident.reported_on)}</span>;
  const text = `Hasta el ${formatDate(incident.sic_due_on)}`;
  return incident.overdue ? <Badge tone="destructive">Vencido: {text}</Badge> : <span>{text}</span>;
}

function StatusBadge({ incident }: { readonly incident: PrivacyIncidentSummary }): JSX.Element {
  return (
    <Badge tone={INCIDENT_STATUS_TONES[incident.status]}>
      {PRIVACY_INCIDENT_STATUSES[incident.status]}
    </Badge>
  );
}

function incidentCells(incident: PrivacyIncidentSummary): ReactNode[] {
  return [
    <Link
      key="code"
      href={B42_PATHS.incident(incident.id)}
      className="font-medium text-primary underline-offset-4 hover:underline"
    >
      {incident.code}
    </Link>,
    <span key="title" className="flex flex-wrap items-center gap-2">
      {incident.title}
      {incident.sensitive ? <Badge tone="warning">Datos sensibles</Badge> : null}
    </span>,
    formatDateTime(incident.detected_at),
    incident.affected_count,
    <SicCell key="sic" incident={incident} />,
    <StatusBadge key="status" incident={incident} />,
  ];
}

function incidentRow(incident: PrivacyIncidentSummary): HrRow {
  return {
    code: incident.code,
    title: incident.title,
    detail: `Detectado el ${formatDateTime(incident.detected_at)}`,
    status: (
      <span className="flex flex-col items-start gap-1">
        <StatusBadge incident={incident} />
        {incident.sensitive ? <Badge tone="warning">Datos sensibles</Badge> : null}
        {incident.overdue ? <SicCell incident={incident} /> : null}
      </span>
    ),
    content: (
      <>
        <FactList
          facts={[
            { label: 'Afectados', value: String(incident.affected_count) },
            { label: 'Reporte a la SIC', value: <SicCell incident={incident} /> },
          ]}
        />
        <RowActions>
          <OpenRecord href={B42_PATHS.incident(incident.id)} label="Abrir el incidente" />
        </RowActions>
      </>
    ),
  };
}

function IncidentTable({ data }: { readonly data: readonly PrivacyIncidentSummary[] }) {
  if (data.length === 0) {
    return (
      <EmptyState
        title="No hay incidentes"
        description="Registre aquí todo incidente de seguridad que comprometa datos personales."
      />
    );
  }
  return (
    <RecordTable
      label="Incidentes con datos personales, los más recientes primero"
      headers={HEADERS}
      items={data}
      keyOf={(incident) => incident.id}
      cellsOf={incidentCells}
      rowOf={incidentRow}
    />
  );
}

export function IncidentsPanel(): JSX.Element {
  const [status, setStatus] = useState('');
  const incidents = usePrivacyIncidents(status);
  return (
    <div className="flex flex-col gap-4">
      <ListToolbar
        action={
          <RowActions>
            <RecordDialog
              triggerLabel="Registrar incidente"
              title="Registrar un incidente"
              description="Desde la detección corren 15 días hábiles para reportarlo a la SIC."
            >
              {() => <IncidentForm />}
            </RecordDialog>
            <ReportExport report="privacy_incidents" />
          </RowActions>
        }
      >
        <div className="max-w-xs">
          <SelectField
            id="incidentes-estado"
            label="Estado"
            required={false}
            options={STATUS_OPTIONS}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
            }}
          />
        </div>
      </ListToolbar>
      <QueryState query={incidents} loadingLabel="Cargando los incidentes">
        {(page) => <IncidentTable data={page.data} />}
      </QueryState>
    </div>
  );
}
