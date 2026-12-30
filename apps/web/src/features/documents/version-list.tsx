'use client';

import type { Document, Version } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { History } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { RecordPath } from '../../components/record-parts';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { HrRows, type HrRow } from '../hr/hr-block';
import { RENDER_LABELS, VERSION_STATUS_LABELS, VERSION_STATUS_TONES, requestPath } from './labels';
import { VersionSteps } from './version-steps';

// Versiones del documento (B18): estado, quién elaboró y quién aprobó, desde cuándo rigió y los
// pasos que la persona puede dar. Desde B19, el paso de su trámite y la solicitud que la originó.

/** Una versión obsoleta sale del camino: lo dice su etiqueta. */
const PATH = ['draft', 'in_review', 'approved', 'current'] as const;

function versionFacts(version: Version) {
  const request = version.change_request;
  return [
    { label: 'Qué cambia', value: version.change_summary },
    ...(request === null
      ? []
      : [
          {
            label: 'Solicitud',
            value: (
              <Link href={requestPath(request.id)} className="text-primary hover:underline">
                {request.code}
              </Link>
            ),
          },
        ]),
    {
      label: 'Elaboró',
      value: `${version.created_by?.name ?? '—'} · ${formatDateTime(version.created_at)}`,
    },
    { label: 'Aprobó', value: version.approved_by?.name ?? '—' },
    { label: 'Rige desde', value: formatDate(version.effective_date) },
  ];
}

function versionRow(document: Document, version: Version): HrRow {
  return {
    title: `Versión ${version.label}`,
    detail: version.step === null ? version.change_summary : `Paso: ${version.step}`,
    status: (
      <Badge tone={VERSION_STATUS_TONES[version.status]}>
        {VERSION_STATUS_LABELS[version.status]}
      </Badge>
    ),
    mark: version.status,
    content: (
      <>
        <RecordPath path={PATH} labels={VERSION_STATUS_LABELS} status={version.status} />
        {version.render_status === 'ready' ? null : (
          <p className="text-muted-foreground">{RENDER_LABELS[version.render_status]}</p>
        )}
        {version.review_note === null ? null : (
          <p className="text-warning-foreground">Devuelta: {version.review_note}</p>
        )}
        <FactList facts={versionFacts(version)} />
        <VersionSteps document={document} version={version} />
      </>
    ),
  };
}

export function VersionList(props: {
  readonly document: Document;
  readonly versions: readonly Version[];
}): JSX.Element {
  if (props.versions.length === 0) {
    return (
      <EmptyState
        icon={<History />}
        title="No hay versiones visibles"
        description="Cuando el documento tenga una versión vigente, aparecerá aquí."
      />
    );
  }
  return (
    <HrRows
      label="Versiones"
      items={props.versions}
      empty=""
      initialOpen={props.document.open_version?.id}
      keyOf={(version) => version.id}
      rowOf={(version) => versionRow(props.document, version)}
    />
  );
}
