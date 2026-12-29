'use client';

import {
  disciplinaryMemoListResponseSchema,
  disciplinaryMemoSchema,
  hrCreatedResponseSchema,
  issueDisciplinaryMemoSchema,
  type DisciplinaryMemo,
  type DisciplinaryMemoSummary,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { HrBlock, HrRows, RowActions } from './hr-block';
import { HrActionButton, HrDialogForm } from './hr-dialog';
import { useHrQuery } from './hr-queries';

// Memorandos de instrucción para Talento humano (B51, E6.2, decisión 54). Son instrucciones u
// orientaciones sobre el trabajo, no sanciones: si hay una falta, se abre un proceso disciplinario.
// La lista no muestra el contenido; «Ver el memorando» lo abre y la consulta queda registrada.

const MEMOS = '/v1/hr/disciplinary-memos';

function IssueMemo(): JSX.Element {
  const api = useApiClient();
  return (
    <HrDialogForm
      allowed
      variant="outline"
      label="Emitir memorando"
      title="Memorando de instrucción"
      description="Úselo para dar una instrucción u orientación sobre el trabajo, no para reprochar una falta: si hay una falta, abra un proceso disciplinario. El colaborador lo verá en «Mi espacio»."
      fields={[
        { key: 'employee_id', label: 'Colaborador', type: 'employee' },
        { key: 'subject', label: 'Asunto' },
        { key: 'body', label: 'Instrucción u orientación', type: 'textarea' },
      ]}
      schema={issueDisciplinaryMemoSchema}
      run={(body, csrfToken, key) =>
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

/** Con cada versión se vuelve a montar: el memorando abierto no queda con datos viejos. */
function MemoContent({ memo }: { readonly memo: DisciplinaryMemoSummary }): JSX.Element {
  const api = useApiClient();
  const [detail, setDetail] = useState<DisciplinaryMemo | null>(null);
  return (
    <>
      <RowActions>
        <HrActionButton
          label="Ver el memorando"
          pendingLabel="Abriendo…"
          variant="primary"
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
      </RowActions>
      {detail === null ? null : (
        <div className="flex w-full flex-col gap-1 rounded-lg bg-muted p-4">
          <strong>{detail.subject}</strong>
          <span>{detail.body}</span>
          {detail.reply === null ? null : <span>Respuesta: {detail.reply}</span>}
        </div>
      )}
    </>
  );
}

function memoTone(memo: DisciplinaryMemoSummary): 'info' | 'success' | 'warning' {
  if (!memo.pdf_ready) return 'info';
  return memo.read_on === null && memo.replied_on === null ? 'warning' : 'success';
}

export function MemoAdmin(): JSX.Element {
  const query = useHrQuery(MEMOS, disciplinaryMemoListResponseSchema);
  return (
    <HrBlock id="memorandos" title="Memorandos de instrucción" action={<IssueMemo />}>
      <QueryState query={query} loadingLabel="Cargando memorandos">
        {({ data }) => (
          <HrRows
            label="Memorandos de instrucción"
            items={data}
            empty="No hay memorandos de instrucción."
            keyOf={(memo) => memo.id}
            rowOf={(memo) => ({
              code: memo.code,
              title: memo.employee.name,
              detail: formatDate(memo.issued_on),
              status: <Badge tone={memoTone(memo)}>{stateOf(memo)}</Badge>,
              content: <MemoContent key={memo.version} memo={memo} />,
            })}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
