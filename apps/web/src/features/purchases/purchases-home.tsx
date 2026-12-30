'use client';

import {
  purchaseOrderListResponseSchema,
  purchaseRequestListResponseSchema,
} from '@arza/contracts';
import { AttentionList, buttonVariants, EmptyState, HighlightCard, StageSummary } from '@arza/ui';
import { ClipboardList, Columns3, FilePlus, FileText, PackageCheck, Plus } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { RequirePermission, usePermissions } from '../session/permissions';
import { purchaseJourney, stageToHighlight, type JourneyStage } from './purchase-journey';
import { usePurchaseQuery } from './purchase-ui';

// Portada de Compras (B22B, boceto 07): el recorrido por etapas y la etapa que pide
// atención, para quien lee todas las compras. Las demás pantallas están en el menú lateral.

const PURCHASE_HOME_PERMISSIONS = [
  'purchase.read',
  'purchase.request.create',
  'purchase.travel.request',
  'asset.read',
] as const;

/** Abre Solicitudes con el formulario de una solicitud nueva. */
const NEW_REQUEST_PATH = '/app/compras/solicitudes?nueva=1';

const STAGE_ICONS = {
  need: <FilePlus />,
  compare: <Columns3 />,
  order: <ClipboardList />,
  receive: <PackageCheck />,
} as const;

function StageCard({ stage }: { readonly stage: JourneyStage }): JSX.Element {
  const count = stage.records.length;
  return (
    <HighlightCard
      title={stage.label}
      description={
        count === 0
          ? 'No hay registros esperando en esta etapa.'
          : `${String(count)} ${count === 1 ? 'registro requiere' : 'registros requieren'} atención en esta etapa.`
      }
    >
      <AttentionList
        linkAs={Link}
        items={stage.records.slice(0, 3).map((record) => ({
          id: record.id,
          title: record.code,
          meta: record.text,
          href: stage.href,
          icon: <FileText />,
        }))}
      />
      <Link
        href={stage.href}
        className={buttonVariants({ variant: 'outline', className: 'self-start' })}
      >
        <ActionIcon label="Abrir" />
        Abrir {stage.caption.toLowerCase()}
      </Link>
    </HighlightCard>
  );
}

/** Etapas a todo el ancho y, debajo, la que pide atención. */
function JourneyView({ stages }: { readonly stages: readonly JourneyStage[] }): JSX.Element {
  const current = stageToHighlight(stages);
  return (
    <div className="flex flex-col gap-5">
      <StageSummary
        label="Etapas de compras"
        linkAs={Link}
        current={current?.key}
        stages={stages.map((stage) => ({
          key: stage.key,
          label: stage.label,
          count: stage.records.length,
          caption: stage.caption,
          href: stage.href,
          icon: STAGE_ICONS[stage.key],
        }))}
      />
      {current ? <StageCard stage={current} /> : null}
    </div>
  );
}

/** Recorrido de compras, solo para quien lee todas las compras. */
function PurchaseJourneyBlock(): JSX.Element {
  const requests = usePurchaseQuery('/v1/purchase-requests', purchaseRequestListResponseSchema);
  const orders = usePurchaseQuery('/v1/purchase-orders', purchaseOrderListResponseSchema);
  return (
    <QueryState query={requests} loadingLabel="Cargando el recorrido de compras">
      {(requestList) => (
        <QueryState query={orders} loadingLabel="Cargando el recorrido de compras">
          {(orderList) => (
            <JourneyView stages={purchaseJourney(requestList.data, orderList.data)} />
          )}
        </QueryState>
      )}
    </QueryState>
  );
}

export function PurchasesHome(): JSX.Element {
  const { can } = usePermissions();
  return (
    <RequirePermission anyOf={PURCHASE_HOME_PERMISSIONS}>
      <div className="flex flex-col gap-5">
        <PageHeader
          title="Compras"
          description="Ubique cada compra en el recorrido desde la solicitud hasta la recepción."
          action={
            can('purchase.request.create') ? (
              <Link href={NEW_REQUEST_PATH} className={buttonVariants()}>
                <Plus aria-hidden="true" />
                Nueva solicitud
              </Link>
            ) : null
          }
        />
        {can('purchase.read') ? (
          <PurchaseJourneyBlock />
        ) : (
          <EmptyState
            icon={<ClipboardList />}
            title="Elija una opción de Compras en el menú"
            description="El recorrido completo solo lo ve quien consulta las compras de toda la empresa."
          />
        )}
      </div>
    </RequirePermission>
  );
}
