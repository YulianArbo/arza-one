'use client';

import {
  disciplinaryMemoListResponseSchema,
  disciplinaryMemoSchema,
  hrCreatedResponseSchema,
  issueDisciplinaryMemoSchema,
  type DisciplinaryMemo,
  type DisciplinaryMemoSummary,
} from '@arza/contracts';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { useActiveEmployees } from './hr-admin-absences';
import { HrActionButton, HrDialogForm, HrList, HrSection } from './hr-dialog';
import { useHrQuery } from './hr-queries';

// Memorandos de instrucción para Talento humano (B51, E6.2, decisión 54). Son instrucciones u
// orientaciones sobre el trabajo, no sanciones: si hay una falta, se abre un proceso disciplinario.
// La lista no muestra el contenido; «Ver el memorando» lo abre y la consulta queda registrada.

const MEMOS = '/v1/hr/disciplinary-memos';

function IssueMemo(): JSX.Element {
  const api = useApiClient();
  const [key] = useState(() => crypto.randomUUID());
  const employees = useActiveEmployees();
  return (
    <HrDialogForm
      allowed
      label="Emitir memorando"
      title="Memorando de instrucción"
      description="Úselo para dar una instrucción u orientación sobre el trabajo, no para reprochar una falta: si hay una falta, abra un proceso disciplinario. El colaborador lo verá en «Mi espacio»."
      fields={[
        { key: 'employee_id', label: 'Colaborador', options: employees },
        { key: 'subject', label: 'Asunto' },
        { key: 'body', label: 'Instrucción u orientación', type: 'textarea' },
      ]}
      schema={issueDisciplinaryMemoSchema}
      run={(body, csrfToken) =>
        api.post(MEMOS, { body, csrfToken, schema: hrCreatedResponseSchema, idempotencyKey: key })
      }
      submitLabel="Emitir"
    />
  );
}

function stateOf(memo: DisciplinaryMemoSummary): string {
  if (!memo.pdf_ready) return 'Generando el PDF';
  if (memo.replied_on !== null) return `Respondido el ${formatDate(memo.replied_on)}`;
  if (memo.read_on !== null) return `Leído el ${formatDate(memo.read_on)}`;
  return 'Sin leer';
}

function MemoRow({ memo }: { readonly memo: DisciplinaryMemoSummary }): JSX.Element {
  const api = useApiClient();
  const [detail, setDetail] = useState<DisciplinaryMemo | null>(null);
  return (
    <>
      <span>
        <strong>{memo.code}</strong> · {memo.employee.name} · {formatDate(memo.issued_on)} ·{' '}
        {stateOf(memo)}
      </span>
      <HrActionButton
        label="Ver el memorando"
        pendingLabel="Abriendo…"
        ariaLabel={`Ver el memorando ${memo.code}`}
        run={async (csrfToken) => {
          setDetail(
            await api.post(`${MEMOS}/${memo.id}/read`, {
              body: {},
              csrfToken,
              schema: disciplinaryMemoSchema,
            }),
          );
        }}
      />
      {memo.pdf_ready ? (
        <SupportButton path={`${MEMOS}/${memo.id}`} label="Abrir el PDF" context={memo.code} />
      ) : null}
      {detail === null ? null : (
        <div className="flex w-full flex-col gap-1 rounded-md bg-muted p-3">
          <strong>{detail.subject}</strong>
          <span>{detail.body}</span>
          {detail.reply === null ? null : <span>Respuesta: {detail.reply}</span>}
        </div>
      )}
    </>
  );
}

export function MemoAdmin(): JSX.Element {
  const query = useHrQuery(MEMOS, disciplinaryMemoListResponseSchema);
  return (
    <HrSection id="memorandos" title="Memorandos de instrucción">
      <IssueMemo />
      <QueryState query={query} loadingLabel="Cargando memorandos">
        {({ data }) => (
          <HrList
            items={data}
            empty="No hay memorandos de instrucción."
            keyOf={(memo) => `${memo.id}:${String(memo.version)}`}
            render={(memo) => <MemoRow memo={memo} />}
          />
        )}
      </QueryState>
    </HrSection>
  );
}
