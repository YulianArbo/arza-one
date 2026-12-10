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
import { PageHeader } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { AppealView } from './discipline-appeal-view';
import { FaultCatalog } from './discipline-faults';
import { Steps } from './discipline-steps';
import { useActiveEmployees } from './hr-admin-absences';
import { HrActionButton, HrDialogForm, HrList, HrSection } from './hr-dialog';
import { MemoAdmin } from './hr-admin-memos';
import { useHrQuery } from './hr-queries';

// Proceso disciplinario con debido proceso (B36, decisión 8; B51, E6.1). Información restringida:
// la lista no muestra el contenido; «Ver el caso» lo descifra y la consulta queda en la auditoría.
// La citación y la decisión en PDF las genera la plataforma con los textos aprobados. Talento humano
// ve la impugnación y su respuesta, que resuelve la Dirección, y emite memorandos (E6.2).

function OpenCase(): JSX.Element {
  const api = useApiClient();
  const [key] = useState(() => crypto.randomUUID());
  const employees = useActiveEmployees();
  return (
    <HrDialogForm
      allowed
      label="Abrir proceso"
      title="Abrir un proceso disciplinario"
      description="Describa los hechos, conductas u omisiones con claridad: qué, cuándo y dónde. El colaborador los verá en la citación."
      fields={[
        { key: 'employee_id', label: 'Colaborador', options: employees },
        { key: 'facts', label: 'Hechos, conductas u omisiones', type: 'textarea' },
      ]}
      schema={openDisciplinarySchema}
      run={(body, csrfToken) =>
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
    <div className="flex w-full flex-col gap-1 rounded-md bg-muted p-3">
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

function CaseRow({ summary }: { readonly summary: DisciplinarySummary }): JSX.Element {
  const api = useApiClient();
  const [detail, setDetail] = useState<DisciplinaryCase | null>(null);
  return (
    <>
      <span>
        <strong>{summary.code}</strong> · {summary.employee.name} ·{' '}
        {DISCIPLINARY_STATUS[summary.status]}
        {summary.hearing_on === null ? null : ` · descargos ${formatDate(summary.hearing_on)}`}
        {summary.decision === null ? null : ` · ${DISCIPLINARY_DECISIONS[summary.decision]}`}
        {summary.appeal_status === 'none' ? null : ` · ${APPEAL_STATUS[summary.appeal_status]}`}
      </span>
      <HrActionButton
        label="Ver el caso"
        pendingLabel="Abriendo…"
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
      {summary.status === 'heard' && detail === null ? (
        <span className="text-sm text-muted-foreground">
          Abra el caso para valorar las pruebas y decidir.
        </span>
      ) : null}
      {detail === null ? null : <CaseView detail={detail} />}
    </>
  );
}

export function DisciplineAdmin(): JSX.Element {
  const query = useHrQuery('/v1/hr/disciplinary-cases', disciplinaryListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Procesos disciplinarios"
        description="Información restringida: cada consulta del caso queda registrada."
      />
      <HrSection id="procesos" title="Procesos">
        <OpenCase />
        <QueryState query={query} loadingLabel="Cargando procesos">
          {({ data }) => (
            <HrList
              items={data}
              empty="No hay procesos disciplinarios."
              // Con cada paso cambia la versión: la fila se vuelve a montar y el caso abierto
              // no queda con datos viejos.
              keyOf={(summary) => `${summary.id}:${String(summary.version)}`}
              render={(summary) => <CaseRow summary={summary} />}
            />
          )}
        </QueryState>
      </HrSection>
      <MemoAdmin />
      <FaultCatalog />
    </div>
  );
}
