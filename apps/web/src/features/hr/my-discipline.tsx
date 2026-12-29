'use client';

import {
  APPEAL_STATUS,
  DISCIPLINARY_DECISIONS,
  FAULT_SANCTIONS,
  NOTICE_CHANNELS,
  REVIEW_OUTCOMES,
  appealDisciplinarySchema,
  ownDisciplinaryListResponseSchema,
  submitDisciplinaryDefenseSchema,
  type OwnDisciplinaryCase,
} from '@arza/contracts';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { bogotaToday } from '../crm/labels';
import { SupportButton } from '../files/support-button';
import { useSession } from '../session/session-provider';
import { HrBlock, HrRows, RowActions, type HrRow } from './hr-block';
import { HrActionButton, HrDialogForm } from './hr-dialog';

// Las citaciones del colaborador en «Mi espacio» (B51, E6.1, decisiones 47 a 49): ve los hechos,
// las faltas, las pruebas y la citación en PDF; confirma que la recibió, y desde ahí corre su
// término de defensa; envía sus descargos por escrito con sus pruebas hasta el día de la diligencia.
// Desde la decisión puede impugnarla dentro de cinco días hábiles y ver la respuesta (E6.2).

const OWN_PATH = '/v1/hr/me/disciplinary-cases';

/** Los documentos que el colaborador abre; el acta y el recibido los tiene firmados. */
const OWN_DOCUMENTS: Readonly<Partial<Record<string, string>>> = {
  citation: 'Abrir la citación',
  decision: 'Abrir la decisión',
  review: 'Abrir la respuesta a la impugnación',
};

function Files({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element {
  const base = `${OWN_PATH}/${item.id}`;
  const documents = item.documents.filter((doc) => doc in OWN_DOCUMENTS);
  return (
    <RowActions>
      {documents.map((doc) => (
        <SupportButton
          key={doc}
          path={`${base}/documents/${doc}`}
          label={OWN_DOCUMENTS[doc] ?? ''}
          context={item.code}
        />
      ))}
      {item.evidence.map((proof) => (
        <SupportButton
          key={proof.id}
          path={`${base}/evidence/${proof.id}`}
          label={`Prueba: ${proof.file_name}`}
          context={item.code}
        />
      ))}
    </RowActions>
  );
}

function Acknowledge({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element | null {
  const api = useApiClient();
  const ready = item.documents.includes('citation');
  if (item.status !== 'cited' || item.notified_on !== null) return null;
  if (!ready) return <span>La citación se está preparando; vuelva en unos minutos.</span>;
  return (
    <HrActionButton
      variant="primary"
      label="Confirmo que recibí la citación"
      pendingLabel="Confirmando…"
      ariaLabel={`Confirmo que recibí la citación ${item.code}`}
      run={(csrfToken) =>
        api.post(`${OWN_PATH}/${item.id}/actions/acknowledge`, { body: {}, csrfToken })
      }
    />
  );
}

function Defense({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element | null {
  const api = useApiClient();
  const open = item.status === 'cited' && item.notified_on !== null;
  if (item.written_defense !== null)
    return <span>Sus descargos escritos: {item.written_defense}</span>;
  return (
    <HrDialogForm
      allowed={open}
      label="Enviar descargos por escrito"
      title={`Descargos escritos · ${item.code}`}
      description="Explique su versión de los hechos y aporte sus pruebas. Solo puede enviarlos una vez, hasta el día de la diligencia; también puede rendirlos verbalmente ese día."
      fields={[{ key: 'defense', label: 'Sus descargos', type: 'textarea' }]}
      attachments={[
        {
          key: 'evidence_file_ids',
          label: 'Sus pruebas (opcional)',
          max: 10,
          uploadPath: '/v1/hr/me/file/uploads',
        },
      ]}
      schema={submitDisciplinaryDefenseSchema}
      run={(body, csrfToken) =>
        api.post(`${OWN_PATH}/${item.id}/actions/defense`, { body, csrfToken })
      }
      submitLabel="Enviar descargos"
    />
  );
}

function Outcome({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element | null {
  if (item.decision === null) return null;
  const days = item.suspension_days === null ? '' : ` (${String(item.suspension_days)} días)`;
  const start =
    item.suspension_starts_on === null || item.appeal_status === 'pending'
      ? ''
      : ` desde el ${formatDate(item.suspension_starts_on)}`;
  return (
    <span>
      Decisión: {DISCIPLINARY_DECISIONS[item.decision]}
      {days}
      {start}. {item.reasoning}
    </span>
  );
}

/** La impugnación: dentro del término, una sola vez; luego su estado y la respuesta. */
function Appeal({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element | null {
  const api = useApiClient();
  if (item.appeal_status !== 'none') {
    return (
      <span>
        {APPEAL_STATUS[item.appeal_status]}
        {item.review_outcome === null
          ? '.'
          : `: ${REVIEW_OUTCOMES[item.review_outcome]}. ${item.review_reasoning ?? ''}`}
      </span>
    );
  }
  const until = item.appeal_until;
  if (until === null || bogotaToday() > until) return null;
  return (
    <HrDialogForm
      allowed
      label="Impugnar la decisión"
      title={`Impugnación · ${item.code}`}
      description={`Puede impugnarla una sola vez, hasta el ${formatDate(until)}. La resolverá la Dirección, una persona distinta de quien decidió; ${item.decision === 'dismissal' ? 'la terminación produce efectos desde su notificación y, si la impugnación prospera, se le reintegra.' : 'mientras tanto, la sanción no se aplica.'}`}
      fields={[{ key: 'reasons', label: 'Por qué no está de acuerdo', type: 'textarea' }]}
      attachments={[
        {
          key: 'evidence_file_ids',
          label: 'Pruebas nuevas (opcional)',
          max: 10,
          uploadPath: '/v1/hr/me/file/uploads',
        },
      ]}
      schema={appealDisciplinarySchema}
      run={(body, csrfToken) =>
        api.post(`${OWN_PATH}/${item.id}/actions/appeal`, { body, csrfToken })
      }
      submitLabel="Enviar impugnación"
    />
  );
}

function Citation({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element {
  const sanctions = new Set(item.faults.flatMap((fault) => fault.sanctions));
  return (
    <>
      <span>Hechos: {item.facts}</span>
      {item.faults.map((fault) => (
        <span key={fault.id}>
          Falta: {fault.article} · {fault.description}
        </span>
      ))}
      <span>
        Sanciones que el reglamento prevé:{' '}
        {[...sanctions].map((sanction) => FAULT_SANCTIONS[sanction]).join(', ')}.
        {item.decision === null ? ' Aún no se ha decidido nada.' : null}
      </span>
      {item.notified_on === null ? null : (
        <span>
          Recibida el {formatDate(item.notified_on)}
          {item.notified_via === null ? null : ` (${NOTICE_CHANNELS[item.notified_via]})`}.
        </span>
      )}
      <Files item={item} />
      <Acknowledge item={item} />
      <Defense item={item} />
      <Outcome item={item} />
      <Appeal item={item} />
    </>
  );
}

function citationRow(item: OwnDisciplinaryCase): HrRow {
  const hearing =
    item.hearing_on === null
      ? null
      : `Diligencia el ${formatDate(item.hearing_on)} a las ${item.hearing_time ?? ''} en ${item.hearing_place ?? ''}`;
  return {
    code: hearing === null ? null : item.code,
    title: hearing ?? item.code,
    detail: item.decision === null ? null : `Decisión: ${DISCIPLINARY_DECISIONS[item.decision]}`,
    mark: `${item.status}:${item.appeal_status}:${item.notified_on ?? ''}`,
    content: <Citation item={item} />,
  };
}

export function MyCitations(): JSX.Element | null {
  const api = useApiClient();
  const { session } = useSession();
  const query = useQuery({
    queryKey: ['hr', 'me', 'disciplinary'],
    queryFn: () =>
      api.post(`${OWN_PATH}/read`, {
        body: {},
        csrfToken: session.csrf_token,
        schema: ownDisciplinaryListResponseSchema,
      }),
  });
  const cases = query.data?.data ?? [];
  if (cases.length === 0) return null;
  return (
    <HrBlock id="mis-citaciones" title="Citaciones de Talento humano">
      <HrRows
        label="Citaciones de Talento humano"
        items={cases}
        empty=""
        initialOpen={cases[0]?.id}
        keyOf={(item) => item.id}
        rowOf={citationRow}
      />
    </HrBlock>
  );
}
