'use client';

import { DISPOSITION_PROPOSAL_STATUSES, type DispositionProposal } from '@arza/contracts';
import { Badge, Button, EmptyState, FactList, SelectField } from '@arza/ui';
import { Archive } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import { DISPOSITION_STATUS_TONES, RETENTION_PATH, dispositionPath, periodLabel } from './labels';
import { useDispositions, useProposeDispositions } from './retention-queries';

// Disposición final (B21, RE-SGC-005): cada mes la plataforma propone los documentos con la
// retención vencida. Calidad revisa y envía; Dirección aprueba o rechaza; la aprobada se ejecuta
// sola y deja el acta. Nada se elimina sin regla vencida y aprobación.

const STATUS_OPTIONS = [
  { value: '', label: 'Todas' },
  ...Object.entries(DISPOSITION_PROPOSAL_STATUSES).map(([value, label]) => ({ value, label })),
];

function proposalRow(proposal: DispositionProposal): HrRow {
  return {
    code: proposal.code,
    title: (
      <span className="inline-block first-letter:uppercase">{periodLabel(proposal.period)}</span>
    ),
    detail: `${String(proposal.to_destroy)} para eliminar · ${String(proposal.to_keep)} para conservar`,
    status: (
      <Badge tone={DISPOSITION_STATUS_TONES[proposal.status]}>
        {DISPOSITION_PROPOSAL_STATUSES[proposal.status]}
      </Badge>
    ),
    mark: proposal.status,
    content: (
      <>
        <FactList facts={[{ label: 'Propuesta el', value: formatDateTime(proposal.created_at) }]} />
        <RowActions>
          <OpenRecord href={dispositionPath(proposal.id)} label="Abrir la propuesta" />
        </RowActions>
      </>
    ),
  };
}

function Proposals({
  proposals,
}: {
  readonly proposals: readonly DispositionProposal[];
}): JSX.Element {
  if (proposals.length === 0) {
    return (
      <EmptyState
        icon={<Archive />}
        title="No hay propuestas de disposición"
        description="Cada mes la plataforma propone los documentos cuya retención venció. Si ninguno venció, no hay propuesta."
      />
    );
  }
  return (
    <HrRows
      label="Propuestas de disposición"
      items={proposals}
      empty=""
      keyOf={(proposal) => proposal.id}
      rowOf={proposalRow}
    />
  );
}

/** «Generar la propuesta del mes»: la misma que crea el sistema cada día, si hay vencidos. */
function ProposeButton(): JSX.Element | null {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const propose = useProposeDispositions((result) => {
    if (result.proposal_id === null) {
      setMessage('Ningún documento tiene la retención vencida: no hay nada que proponer.');
    } else {
      router.push(dispositionPath(result.proposal_id));
    }
  });
  if (!usePermissions().can('doc.retention.manage')) return null;
  const run = (): void => {
    setMessage(null);
    propose.execute(undefined);
  };
  return (
    <div className="flex flex-col items-start gap-1">
      <Button type="button" onClick={run} disabled={propose.pending}>
        {propose.pending ? 'Revisando…' : 'Generar la propuesta del mes'}
      </Button>
      {message === null ? null : (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
      {propose.error === null ? null : <FormError error={propose.error} />}
      {propose.dialog}
    </div>
  );
}

export function DispositionList(): JSX.Element {
  const [status, setStatus] = useState('');
  const proposals = useDispositions(status);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Disposición final"
        description="Propuestas mensuales de los documentos con la retención vencida y sus actas. Nada se elimina sin regla vencida y aprobación."
      />
      <ListToolbar action={<ProposeButton />}>
        <SelectField
          id="disposicion-estado"
          label="Estado"
          required={false}
          value={status}
          options={STATUS_OPTIONS}
          onChange={(event) => {
            setStatus(event.target.value);
          }}
        />
      </ListToolbar>
      <Link href={RETENTION_PATH} className="self-start text-sm text-primary hover:underline">
        Ver la tabla de retención
      </Link>
      <QueryState query={proposals} loadingLabel="Cargando las propuestas">
        {(data) => <Proposals proposals={data.data} />}
      </QueryState>
    </div>
  );
}
