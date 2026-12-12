'use client';

import {
  ownDisciplinaryMemoListResponseSchema,
  replyDisciplinaryMemoSchema,
  type DisciplinaryMemo,
} from '@arza/contracts';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { SupportButton } from '../files/support-button';
import { useSession } from '../session/session-provider';
import { HrActionButton, HrDialogForm, HrList, HrSection } from './hr-dialog';

// Los memorandos de instrucción del colaborador en «Mi espacio» (B51, E6.2, decisión 54): una
// instrucción de Talento humano que no es una sanción. Lo lee, abre el PDF, confirma la lectura y,
// si quiere, responde una vez por escrito.

const OWN_PATH = '/v1/hr/me/disciplinary-memos';

function Acknowledge({ memo }: { readonly memo: DisciplinaryMemo }): JSX.Element | null {
  const api = useApiClient();
  if (memo.read_on !== null) return <span>Lectura confirmada el {formatDate(memo.read_on)}.</span>;
  return (
    <HrActionButton
      label="Confirmo que lo leí"
      pendingLabel="Confirmando…"
      ariaLabel={`Confirmo que leí el memorando ${memo.code}`}
      run={(csrfToken) =>
        api.post(`${OWN_PATH}/${memo.id}/actions/acknowledge`, { body: {}, csrfToken })
      }
    />
  );
}

function Reply({ memo }: { readonly memo: DisciplinaryMemo }): JSX.Element | null {
  const api = useApiClient();
  if (memo.reply !== null) return <span>Su respuesta: {memo.reply}</span>;
  return (
    <HrDialogForm
      allowed={memo.read_on !== null}
      label="Responder"
      title={`Respuesta al memorando · ${memo.code}`}
      description="Puede responder una sola vez; su respuesta queda unida al memorando."
      fields={[{ key: 'reply', label: 'Su respuesta u observaciones', type: 'textarea' }]}
      schema={replyDisciplinaryMemoSchema}
      run={(body, csrfToken) =>
        api.post(`${OWN_PATH}/${memo.id}/actions/reply`, { body, csrfToken })
      }
      submitLabel="Enviar respuesta"
    />
  );
}

function Memo({ memo }: { readonly memo: DisciplinaryMemo }): JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <strong>
        {memo.code} · {formatDate(memo.issued_on)} · {memo.subject}
      </strong>
      <span>{memo.body}</span>
      <span className="text-sm text-muted-foreground">
        No es una sanción: es una instrucción sobre su trabajo.
      </span>
      <div className="flex flex-wrap gap-2">
        <SupportButton
          path={`${OWN_PATH}/${memo.id}`}
          label="Abrir el memorando"
          context={memo.code}
        />
      </div>
      <Acknowledge memo={memo} />
      <Reply memo={memo} />
    </div>
  );
}

export function MyMemos(): JSX.Element | null {
  const api = useApiClient();
  const { session } = useSession();
  const query = useQuery({
    queryKey: ['hr', 'me', 'disciplinary-memos'],
    queryFn: () =>
      api.post(`${OWN_PATH}/read`, {
        body: {},
        csrfToken: session.csrf_token,
        schema: ownDisciplinaryMemoListResponseSchema,
      }),
  });
  const memos = query.data?.data ?? [];
  if (memos.length === 0) return null;
  return (
    <HrSection id="mis-memorandos" title="Memorandos de Talento humano">
      <HrList
        items={memos}
        empty=""
        keyOf={(memo) => `${memo.id}:${String(memo.version)}`}
        render={(memo) => <Memo memo={memo} />}
      />
    </HrSection>
  );
}
