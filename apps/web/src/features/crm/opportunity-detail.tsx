'use client';

import { isOpenStage, OPEN_STAGES, type OpportunityDetail } from '@arza/contracts';
import { Badge, SectionTabs, type SectionTab } from '@arza/ui';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RecordPath, RecordState } from '../../components/record-parts';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { partyPath } from '../parties/labels';
import { usePermissions } from '../session/permissions';
import { ActivitiesPanel } from './activities-panel';
import { factLink, FactsCard, type Fact } from './crm-facts';
import { CRM_PATHS, formatPesos, OPPORTUNITY_STAGES, STAGE_TONES } from './labels';
import { OpportunityActions } from './opportunity-actions';
import { OpportunityQuotes } from './opportunity-quotes';
import { useOpportunity } from './queries';

// Ficha de la oportunidad (B22, numeral 16.3): etapa, acciones permitidas, valores y actividades.

function factsOf(opportunity: OpportunityDetail): Fact[] {
  const facts: Fact[] = [
    ['Cliente', factLink(partyPath(opportunity.party.id), opportunity.party.name)],
    [
      'Valor estimado',
      <span key="valor" className="tabular-nums">
        {formatPesos(opportunity.estimated_value)}
      </span>,
    ],
    ['Probabilidad', `${String(opportunity.probability)} %`],
    [
      'Valor ponderado',
      <span key="ponderado" className="tabular-nums">
        {formatPesos(opportunity.weighted_value)}
      </span>,
    ],
    ['Cierre esperado', formatDate(opportunity.expected_close)],
    ['Responsable', opportunity.owner?.name ?? '—'],
    ['Registrada', formatDateTime(opportunity.created_at)],
  ];
  if (opportunity.lead !== null) {
    facts.push([
      'Viene del prospecto',
      factLink(CRM_PATHS.lead(opportunity.lead.id), opportunity.lead.code),
    ]);
  }
  if (opportunity.closed_at !== null)
    facts.push(['Cerrada', formatDateTime(opportunity.closed_at)]);
  if (opportunity.lost_reason !== null) {
    const note = opportunity.lost_note === null ? '' : `: ${opportunity.lost_note}`;
    facts.push(['Motivo de pérdida', `${opportunity.lost_reason.label}${note}`]);
  }
  return facts;
}

/** Etapas abiertas y ganada; perdida se sale del camino. */
const OPPORTUNITY_PATH = [...OPEN_STAGES, 'won'] as const;

function tabsOf(opportunity: OpportunityDetail, canReadQuotes: boolean): readonly SectionTab[] {
  const { id } = opportunity;
  const open = isOpenStage(opportunity.stage);
  const quotes: SectionTab = {
    id: 'cotizaciones',
    label: 'Cotizaciones',
    content: () => <OpportunityQuotes opportunityId={id} open={open} />,
  };
  return [
    {
      id: 'datos',
      label: 'Datos',
      content: () => <FactsCard title="Datos de la oportunidad" facts={factsOf(opportunity)} />,
    },
    ...(canReadQuotes ? [quotes] : []),
    {
      id: 'actividades',
      label: 'Actividades',
      content: () => <ActivitiesPanel target={{ leadId: null, opportunityId: id }} open={open} />,
    },
  ];
}

function Detail({ opportunity }: { readonly opportunity: OpportunityDetail }): JSX.Element {
  const canReadQuotes = usePermissions().can('crm.quote.read');
  const { stage, title } = opportunity;
  return (
    <>
      <PageHeader
        title={title}
        description={`Oportunidad ${opportunity.code}`}
        status={<Badge tone={STAGE_TONES[stage]}>{OPPORTUNITY_STAGES[stage]}</Badge>}
      />
      <RecordState>
        <RecordPath path={OPPORTUNITY_PATH} labels={OPPORTUNITY_STAGES} status={stage} />
        <OpportunityActions opportunity={opportunity} />
      </RecordState>
      <SectionTabs label={`Ficha de ${title}`} tabs={tabsOf(opportunity, canReadQuotes)} />
    </>
  );
}

export function OpportunityDetailPanel({ id }: { readonly id: string }): JSX.Element {
  const opportunity = useOpportunity(id);
  return (
    <div className="flex flex-col gap-5">
      {/* «Volver a Comercial» está en la barra superior (B22B). */}
      <QueryState query={opportunity} loadingLabel="Cargando la oportunidad">
        {(data) => <Detail opportunity={data} />}
      </QueryState>
    </div>
  );
}
