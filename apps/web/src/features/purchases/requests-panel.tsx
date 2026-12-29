'use client';

import { purchaseRequestListResponseSchema, type PurchaseRequest } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import { ShoppingCart } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { OpenRecord } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { NewRecord } from '../finance/ledger-ui';
import { RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import { REQUEST_STATUS, REQUEST_TONES, TIER_LABELS, quotesText } from './labels';
import { PurchaseButton, RejectForm, usePurchaseQuery } from './purchase-ui';
import { RequestForm } from './request-form';

// Solicitudes de compra (B33): el colaborador pide y envía las suyas; otra persona las aprueba o
// rechaza. El tramo alto lo aprueba la Dirección.

const DESCRIPTIONS = {
  all: 'Solicitudes de compra de la empresa. Las aprueba una persona distinta de quien las pidió.',
  mine: 'Pida sus compras, envíelas a aprobación y siga su estado.',
};

/** startNew: llega desde «Nueva solicitud» de la portada y abre el formulario (B22B). */
export function RequestsPanel({ startNew = false }: { readonly startNew?: boolean }): JSX.Element {
  const { can } = usePermissions();
  const all = can('purchase.read');
  const path = all ? '/v1/purchase-requests' : '/v1/purchase-requests/mine';
  const requests = usePurchaseQuery(path, purchaseRequestListResponseSchema);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Solicitudes de compra"
        description={all ? DESCRIPTIONS.all : DESCRIPTIONS.mine}
      />
      <NewRecord
        allowed={can('purchase.request.create')}
        startOpen={startNew}
        label="Nueva solicitud"
        title="Nueva solicitud de compra"
        description="Queda en borrador hasta que usted la envíe a aprobación."
      >
        {(close) => <RequestForm onDone={close} />}
      </NewRecord>
      <QueryState query={requests} loadingLabel="Cargando solicitudes de compra">
        {(result) =>
          result.data.length === 0 ? (
            <EmptyState
              icon={<ShoppingCart />}
              title="Aún no hay solicitudes de compra"
              description="Las solicitudes aparecerán aquí con su estado."
            />
          ) : (
            <RequestTable requests={result.data} />
          )
        }
      </QueryState>
    </div>
  );
}

function RequestStatus({ request }: { readonly request: PurchaseRequest }): JSX.Element {
  return <Badge tone={REQUEST_TONES[request.status]}>{REQUEST_STATUS[request.status]}</Badge>;
}

function requestCells(request: PurchaseRequest): readonly ReactNode[] {
  return [
    <span key="codigo" className="font-medium">
      {request.code}
    </span>,
    <div key="descripcion">
      {request.description}
      <span className="block text-xs text-muted-foreground">Pide: {request.requester.name}</span>
    </div>,
    request.cost_center.code,
    formatPesos(request.approval_amount),
    <Requirement key="exige" request={request} />,
    <div key="estado">
      <RequestStatus request={request} />
      {request.decision_note === null ? null : (
        <span className="block text-xs text-muted-foreground">{request.decision_note}</span>
      )}
    </div>,
    <RequestActions key="acciones" request={request} />,
  ];
}

function requestRow(request: PurchaseRequest): HrRow {
  const note = request.decision_note;
  return {
    code: request.code,
    title: request.description,
    detail: `Pide: ${request.requester.name}`,
    status: <RequestStatus request={request} />,
    mark: request.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Centro de costo', value: request.cost_center.code },
            { label: 'Valor', value: formatPesos(request.approval_amount) },
            { label: 'Exige', value: <Requirement request={request} /> },
            ...(note === null ? [] : [{ label: 'Nota de la decisión', value: note }]),
          ]}
        />
        <RowActions>
          <RequestActions request={request} />
        </RowActions>
      </>
    ),
  };
}

function RequestTable({
  requests,
}: {
  readonly requests: readonly PurchaseRequest[];
}): JSX.Element {
  return (
    <RecordTable
      label="Solicitudes de compra"
      headers={['Código', 'Descripción', 'Centro de costo', 'Valor', 'Exige', 'Estado', '']}
      items={requests}
      keyOf={(request) => request.id}
      cellsOf={requestCells}
      rowOf={requestRow}
    />
  );
}

function Requirement({ request }: { readonly request: PurchaseRequest }): JSX.Element {
  if (request.tier === null || request.min_quotes === null) {
    return <span className="text-xs text-muted-foreground">Sin topes vigentes</span>;
  }
  return (
    <>
      {quotesText(request.min_quotes)}
      <span className="block text-xs text-muted-foreground">{TIER_LABELS[request.tier]}</span>
    </>
  );
}

function RequestActions({ request }: { readonly request: PurchaseRequest }): JSX.Element | null {
  const api = useApiClient();
  const { can } = usePermissions();
  if (request.status === 'draft' && request.mine) {
    return (
      <PurchaseButton
        label="Enviar a aprobación"
        variant="primary"
        pendingLabel="Enviando…"
        ariaLabel={`Enviar a aprobación la solicitud ${request.code}`}
        run={(csrfToken) =>
          api.post(`/v1/purchase-requests/${request.id}/submission`, {
            body: {},
            version: request.version,
            csrfToken,
          })
        }
      />
    );
  }
  if (request.status === 'in_approval' && can('purchase.request.approve')) {
    return <RequestDecision request={request} />;
  }
  const quoting = request.status === 'approved' || request.status === 'quoted';
  if (quoting && can('purchase.order.issue')) {
    return <OpenRecord href="/app/compras/cuadro-comparativo" label="Ir al cuadro comparativo" />;
  }
  return null;
}

function RequestDecision({ request }: { readonly request: PurchaseRequest }): JSX.Element {
  const api = useApiClient();
  const { can } = usePermissions();
  const path = `/v1/purchase-requests/${request.id}`;
  if (request.mine) {
    return <span className="text-xs text-muted-foreground">La aprueba otra persona</span>;
  }
  if (request.tier === 'high' && !can('purchase.request.approve_high')) {
    return <span className="text-xs text-muted-foreground">La aprueba la Dirección</span>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      <PurchaseButton
        label="Aprobar"
        variant="primary"
        pendingLabel="Aprobando…"
        ariaLabel={`Aprobar la solicitud ${request.code}`}
        run={(csrfToken) =>
          api.post(`${path}/approval`, { body: {}, version: request.version, csrfToken })
        }
      />
      <RejectDialog request={request} />
    </div>
  );
}

function RejectDialog({ request }: { readonly request: PurchaseRequest }): JSX.Element {
  const api = useApiClient();
  return (
    <RecordDialog
      triggerLabel="Rechazar"
      triggerAriaLabel={`Rechazar la solicitud ${request.code}`}
      title={`Rechazar la solicitud ${request.code}`}
      description="Escriba el motivo; la persona que la pidió lo verá."
      variant="outline"
    >
      {(close) => (
        <RejectForm
          fieldId="request-reject-reason"
          submitLabel="Rechazar solicitud"
          onDone={close}
          run={(body, csrfToken) =>
            api.post(`/v1/purchase-requests/${request.id}/rejection`, {
              body,
              version: request.version,
              csrfToken,
            })
          }
        />
      )}
    </RecordDialog>
  );
}
