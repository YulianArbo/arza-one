'use client';

import {
  DISCIPLINARY_DECISIONS,
  FAULT_SANCTIONS,
  NOTICE_CHANNELS,
  ownDisciplinaryListResponseSchema,
  submitDisciplinaryDefenseSchema,
  type OwnDisciplinaryCase,
} from '@arza/contracts';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { SupportButton } from '../files/support-button';
import { useSession } from '../session/session-provider';
import { HrActionButton, HrDialogForm, HrList, HrSection } from './hr-dialog';

// Las citaciones del colaborador en «Mi espacio» (B51, E6.1, decisiones 47 a 49): ve los hechos,
// las faltas, las pruebas y la citación en PDF; confirma que la recibió, y desde ahí corre su
// término de defensa; envía sus descargos por escrito con sus pruebas hasta el día de la diligencia.

const OWN_PATH = '/v1/hr/me/disciplinary-cases';

function Files({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element {
  const base = `${OWN_PATH}/${item.id}`;
  const documents = item.documents.filter((doc) => doc === 'citation' || doc === 'decision');
  return (
    <div className="flex flex-wrap gap-2">
      {documents.map((doc) => (
        <SupportButton
          key={doc}
          path={`${base}/documents/${doc}`}
          label={doc === 'citation' ? 'Abrir la citación' : 'Abrir la decisión'}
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
    </div>
  );
}

function Acknowledge({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element | null {
  const api = useApiClient();
  const ready = item.documents.includes('citation');
  if (item.status !== 'cited' || item.notified_on !== null) return null;
  if (!ready) return <span>La citación se está preparando; vuelva en unos minutos.</span>;
  return (
    <HrActionButton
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
  return (
    <span>
      Decisión: {DISCIPLINARY_DECISIONS[item.decision]}
      {days}. {item.reasoning}
    </span>
  );
}

function Citation({ item }: { readonly item: OwnDisciplinaryCase }): JSX.Element {
  const sanctions = new Set(item.faults.flatMap((fault) => fault.sanctions));
  return (
    <div className="flex flex-col gap-1">
      <strong>
        {item.code}
        {item.hearing_on === null
          ? null
          : ` · Diligencia el ${formatDate(item.hearing_on)} a las ${item.hearing_time ?? ''} en ${item.hearing_place ?? ''}`}
      </strong>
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
    </div>
  );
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
    <HrSection id="mis-citaciones" title="Citaciones de Talento humano">
      <HrList
        items={cases}
        empty=""
        keyOf={(item) => item.id}
        render={(item) => <Citation item={item} />}
      />
    </HrSection>
  );
}
