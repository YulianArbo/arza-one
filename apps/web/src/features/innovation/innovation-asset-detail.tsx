'use client';

import {
  IP_KINDS,
  IP_STATUSES,
  downloadLinkResponseSchema,
  ipAssetDetailSchema,
} from '@arza/contracts';
import { FactList, HighlightCard, PageHeader } from '@arza/ui';
import type { JSX } from 'react';

import { BackToList, RecordPath, RecordState } from '../../components/record-parts';
import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { RowActions } from '../hr/hr-block';
import { HrActionButton } from '../hr/hr-dialog';
import { AssetBadges, assetFacts, expiry } from './innovation-portfolio';
import { IpAssetForm } from './ip-asset-form';
import { AuthorsSection } from './ip-authors';
import { useInnQuery } from './innovation-queries';

// Ficha de un activo de propiedad intelectual (B40): sus datos, su certificado y la cadena de
// titularidad con la cesión de cada autor (decisión 8).

/** Lo que recorre un registro; vencido o abandonado se sale del camino. */
const PATH = ['proposed', 'filed', 'registered'] as const;

function CertificateLink(props: { readonly id: string; readonly code: string }): JSX.Element {
  const api = useApiClient();
  return (
    <HrActionButton
      label="Descargar certificado"
      pendingLabel="Preparando…"
      ariaLabel={`Descargar certificado de ${props.code}`}
      run={async (csrfToken) => {
        const link = await api.post(
          `/v1/innovation/ip-assets/${props.id}/certificate/download-link`,
          { body: {}, csrfToken, schema: downloadLinkResponseSchema },
        );
        window.open(link.url, '_self');
      }}
    />
  );
}

const BACK = (
  <BackToList href="/app/innovacion/propiedad-intelectual" label="Volver al portafolio" />
);

export function InnovationAssetDetail({ id }: { readonly id: string }): JSX.Element {
  const query = useInnQuery(`/v1/innovation/ip-assets/${id}`, ipAssetDetailSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando el activo">
      {(asset) => (
        <div className="flex flex-col gap-5">
          <PageHeader
            title={`${asset.code} · ${asset.title}`}
            description={asset.notes ?? ''}
            status={<AssetBadges asset={asset} />}
            eyebrow={BACK}
          />
          <RecordState>
            <RecordPath path={PATH} labels={IP_STATUSES} status={asset.status} />
            <RowActions>
              <IpAssetForm asset={asset} />
              {asset.certificate === null ? null : (
                <CertificateLink id={asset.id} code={asset.code} />
              )}
            </RowActions>
          </RecordState>
          <HighlightCard title="Datos del activo">
            <FactList
              facts={[
                { label: 'Tipo', value: IP_KINDS[asset.kind] },
                { label: 'Vencimiento', value: expiry(asset) },
                ...assetFacts(asset),
              ]}
            />
          </HighlightCard>
          <AuthorsSection asset={asset} />
        </div>
      )}
    </QueryState>
  );
}
