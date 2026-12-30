'use client';

import { IP_KINDS, IP_STATUSES, ipAssetListResponseSchema, type IpAsset } from '@arza/contracts';
import { Badge, FactList, PageHeader, type Fact } from '@arza/ui';
import type { JSX } from 'react';

import { OpenRecord } from '../../components/record-parts';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { ReportExport } from '../reports/report-export';
import { IpAssetForm } from './ip-asset-form';
import { useInnQuery } from './innovation-queries';

// Portafolio de propiedad intelectual (B40, ficha 17.16; RE-INN-001): marcas, registros de
// software y dominios, del vencimiento más próximo al más lejano, con su alerta de renovación.

const ASSET_STATUS_TONE = {
  proposed: 'info',
  filed: 'warning',
  registered: 'success',
  expired: 'destructive',
  abandoned: 'neutral',
} as const;

export function expiry(asset: IpAsset): string {
  if (asset.expires_on === null) return asset.kind === 'software' ? 'No vence' : 'Sin vencimiento';
  const days = asset.days_to_expiry ?? 0;
  const left = days < 0 ? `venció hace ${String(-days)} días` : `faltan ${String(days)} días`;
  return `Vence el ${formatDate(asset.expires_on)} (${left})`;
}

/** Estado del activo y lo que está pendiente. */
export function AssetBadges({ asset }: { readonly asset: IpAsset }): JSX.Element {
  return (
    <span className="flex flex-wrap gap-2">
      <Badge tone={ASSET_STATUS_TONE[asset.status]}>{IP_STATUSES[asset.status]}</Badge>
      {asset.renewal_due ? <Badge tone="warning">Renovación por gestionar</Badge> : null}
      {asset.kind === 'software' && !asset.chain_complete ? (
        <Badge tone="destructive">Sin cesión de autores</Badge>
      ) : null}
    </span>
  );
}

export function assetFacts(asset: IpAsset): Fact[] {
  const facts: Fact[] = [
    { label: 'Titular', value: asset.holder },
    { label: 'Entidad', value: asset.office },
    { label: 'Responsable', value: asset.responsible.name },
  ];
  if (asset.registry_number !== null) {
    facts.push({ label: 'Registro', value: asset.registry_number });
  }
  if (asset.nice_classes !== null) facts.push({ label: 'Clases', value: asset.nice_classes });
  return facts;
}

function assetRow(asset: IpAsset): HrRow {
  return {
    code: asset.code,
    title: asset.title,
    detail: `${IP_KINDS[asset.kind]} · ${expiry(asset)}`,
    status: <AssetBadges asset={asset} />,
    content: (
      <>
        <FactList facts={assetFacts(asset)} />
        <RowActions>
          <OpenRecord
            href={`/app/innovacion/propiedad-intelectual/${asset.id}`}
            label="Ver ficha y autores"
          />
        </RowActions>
      </>
    ),
  };
}

export function InnovationPortfolio(): JSX.Element {
  const query = useInnQuery('/v1/innovation/ip-assets', ipAssetListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Propiedad intelectual"
        description="Marcas, registros de software y dominios. Una marca avisa su renovación seis meses antes; un dominio, 60 días antes."
      />
      <div className="flex flex-wrap gap-3">
        <IpAssetForm />
        <ReportExport report="ip_portfolio" />
      </div>
      <HrBlock id="portafolio" title="Portafolio (RE-INN-001)">
        <QueryState query={query} loadingLabel="Cargando el portafolio">
          {({ data }) => (
            <HrRows
              label="Portafolio de propiedad intelectual"
              items={data}
              empty="Aún no hay activos en el portafolio."
              keyOf={(item) => item.id}
              rowOf={assetRow}
            />
          )}
        </QueryState>
      </HrBlock>
    </div>
  );
}
