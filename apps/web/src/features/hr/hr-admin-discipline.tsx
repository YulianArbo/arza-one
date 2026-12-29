'use client';

import {
  APPEAL_STATUS,
  DISCIPLINARY_DECISIONS,
  DISCIPLINARY_STATUS,
  HEARING_MODES,
  NOTICE_CHANNELS,
  disciplinaryCaseSchema,
  disciplinaryListResponseSchema,
  hrCreatedResponseSchema,
  openDisciplinarySchema,
  type DisciplinaryCase,
  type DisciplinaryDocument,
  type DisciplinarySummary,
} from '@arza/contracts';
import { Badge, PageHeader } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { AppealView } from './discipline-appeal-view';
import { FaultCatalog } from './discipline-faults';
import { Steps } from './discipline-steps';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from './hr-block';
import { HrActionButton, HrDialogForm } from './hr-dialog';
import { MemoAdmin } from './hr-admin-memos';
import { useHrQuery } from './hr-queries';

// Proceso disciplinario con debido proceso (B36, decisión 8; B51, E6.1). Información restringida:
// la lista no muestra el contenido; «Ver el caso» lo descifra y la consulta queda en la auditoría.
// La citación y la decisión en PDF las genera la plataforma con los textos aprobados. Talento humano
// ve la impugnación y su respuesta, que resuelve la Dirección, y emite memorandos (E6.2).

function OpenCase(): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      label="Abrir proceso"
      title="Abrir un proceso disciplinario"
      description="Describa los hechos, conductas u omisiones con claridad: qué, cuándo y dónde. El colaborador los verá en la citación."
      fields={[
        { key: 'employee_id', label: 'Colaborador', type: 'employee' },
        {
          key: 'facts',
          label: 'Hechos, conductas u omisiones',
          help: 'Qué pasó, cuándo, dónde y quién lo vio. Escriba hechos, no opiniones ni conclusiones.',
          type: 'textarea',
        },
      ]}
      schema={openDisciplinarySchema}
      run={(body, csrfToken, key) =>
        api.post('/v1/hr/disciplinary-cases', {
          body,
          csrfToken,
          schema: hrCreatedResponseSchema,
          idempotencyKey: key,
        })
      }
      submitLabel="Abrir proceso"
    />
  );
}

const DOCUMENT_LABELS: Readonly<Record<DisciplinaryDocument, string>> = {
  citation: 'citación',
  notice_receipt: 'recibido de la citación',
  hearing_record: 'acta de la diligencia',
  decision: 'decisión',
  review: 'respuesta a la impugnación',
};

function Line(props: { readonly label: string; readonly value: string | null }) {
  return props.value === null ? null : (
    <span>
      {props.label}: {props.value}
    </span>
  );
}

const CASES = '/v1/hr/disciplinary-cases';

function CaseFiles(props: { readonly detail: DisciplinaryCase; readonly root: string }) {
  const { detail } = props;
  const base = `${props.root}/${detail.id}`;
  return (
    <div className="flex flex-wrap gap-2">
      {detail.documents.map((document) => (
        <SupportButton
          key={document}
          path={`${base}/documents/${document}`}
          label={`Abrir ${DOCUMENT_LABELS[document]}`}
          context={detail.code}
        />
      ))}
      {detail.evidence.map((item) => (
        <SupportButton
          key={item.id}
          path={`${base}/evidence/${item.id}`}
          label={`Prueba ${item.party === 'company' ? 'de la empresa' : 'del colaborador'}: ${item.file_name}`}
          context={detail.code}
        />
      ))}
    </div>
  );
}

function hearingOf(detail: DisciplinaryCase): string | null {
  if (detail.hearing_on === null) return null;
  return `${formatDate(detail.hearing_on)} ${detail.hearing_time ?? ''} · ${detail.hearing_place ?? ''}`;
}

function noticeOf(detail: DisciplinaryCase): string {
  if (detail.notified_on === null) return 'pendiente';
  const channel = detail.notified_via === null ? '' : ` · ${NOTICE_CHANNELS[detail.notified_via]}`;
  return `${formatDate(detail.notified_on)}${channel}`;
}

/** El caso descifrado; `root` es la ruta de quien lo consulta (Talento humano o la Dirección). */
export function CaseView(props: {
  readonly detail: DisciplinaryCase;
  readonly root?: string;
}): JSX.Element {
  const { detail } = props;
  const mode = detail.hearing_mode === null ? null : HEARING_MODES[detail.hearing_mode];
  return (
    <div className="flex w-full flex-col gap-1 rounded-lg bg-muted p-4">
      <span>Hechos: {detail.facts}</span>
      {detail.faults.map((fault) => (
        <span key={fault.id}>
          Falta: {fault.article} · {fault.description}
          {fault.proven ? ' · Probada' : null}
        </span>
      ))}
      <Line label="Diligencia citada" value={hearingOf(detail)} />
      {detail.status === 'opened' ? null : <Line label="Notificación" value={noticeOf(detail)} />}
      <Line label="Descargos escritos" value={detail.written_defense} />
      <Line label="Defensa" value={mode} />
      <Line label="Descargos verbales" value={detail.statement} />
      <Line label="Representantes sindicales" value={detail.union_representatives} />
      <Line label="Ajustes razonables" value={detail.adjustments} />
      <Line label="Motivación" value={detail.reasoning} />
      <AppealView detail={detail} />
      <CaseFiles detail={detail} root={props.root ?? CASES} />
    </div>
  );
}

/** Con cada paso cambia la versión y se vuelve a montar: el caso abierto no queda con datos viejos. */
function CaseContent({ summary }: { readonly summary: DisciplinarySummary }): JSX.Element {
  const api = useApiClient();
  const [detail, setDetail] = useState<DisciplinaryCase | null>(null);
  const readFirst = summary.status === 'heard' && detail === null;
  return (
    <>
      <RowActions>
        <HrActionButton
          label="Ver el caso"
          pendingLabel="Abriendo…"
          variant={readFirst ? 'primary' : 'outline'}
          ariaLabel={`Ver el caso ${summary.code}`}
          run={async (csrfToken) => {
            setDetail(
              await api.post(`/v1/hr/disciplinary-cases/${summary.id}/read`, {
                body: {},
                csrfToken,
                schema: disciplinaryCaseSchema,
              }),
            );
          }}
        />
        <Steps summary={summary} detail={detail} />
      </RowActions>
      {readFirst ? <HrNote>Abra el caso para valorar las pruebas y decidir.</HrNote> : null}
      {detail === null ? null : <CaseView detail={detail} />}
    </>
  );
}

const STATUS_TONE = {
  opened: 'warning',
  cited: 'info',
  heard: 'warning',
  decided: 'success',
} as const;

function caseRow(summary: DisciplinarySummary): HrRow {
  return {
    code: summary.code,
    title: summary.employee.name,
    detail: [
      ...(summary.hearing_on === null ? [] : [`Descargos ${formatDate(summary.hearing_on)}`]),
      ...(summary.decision === null ? [] : [DISCIPLINARY_DECISIONS[summary.decision]]),
      ...(summary.appeal_status === 'none' ? [] : [APPEAL_STATUS[summary.appeal_status]]),
    ].join(' · '),
    status: <Badge tone={STATUS_TONE[summary.status]}>{DISCIPLINARY_STATUS[summary.status]}</Badge>,
    mark: String(summary.version),
    content: <CaseContent key={summary.version} summary={summary} />,
  };
}

export function DisciplineAdmin(): JSX.Element {
  const query = useHrQuery('/v1/hr/disciplinary-cases', disciplinaryListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Procesos disciplinarios"
        description="Información restringida: cada consulta del caso queda registrada."
      />
      <HrBlock id="procesos" title="Procesos" action={<OpenCase />}>
        <QueryState query={query} loadingLabel="Cargando procesos">
          {({ data }) => (
            <HrRows
              label="Procesos"
              items={data}
              empty="No hay procesos disciplinarios."
              keyOf={(summary) => summary.id}
              rowOf={caseRow}
            />
          )}
        </QueryState>
      </HrBlock>
      <MemoAdmin />
      <FaultCatalog />
    </div>
  );
}
