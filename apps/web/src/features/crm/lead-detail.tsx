'use client';

import type { LeadDetail } from '@arza/contracts';
import { Badge, HighlightCard, SectionTabs, type SectionTab } from '@arza/ui';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { BackToList, RecordPath, RecordState } from '../../components/record-parts';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { partyPath } from '../parties/labels';
import { ActivitiesPanel } from './activities-panel';
import { factLink, FactsCard, type Fact } from './crm-facts';
import { CRM_PATHS, LEAD_STATUS_TONES, LEAD_STATUSES } from './labels';
import { LeadActions } from './lead-actions';
import { useLead } from './queries';

// Ficha del prospecto (B22, numeral 16.3): estado, acciones permitidas, sus datos, la autorización
// de tratamiento y sus actividades.

function factsOf(lead: LeadDetail): Fact[] {
  const facts: Fact[] = [
    ['Persona', factLink(partyPath(lead.person.id), lead.person.name)],
    ['Correo', lead.email ?? '—'],
    ['Teléfono', lead.phone ?? '—'],
    ['Empresa', lead.company_name ?? '—'],
    ['Origen', lead.other_detail ?? lead.source.label],
    ['Campaña', lead.campaign?.name ?? '—'],
    ['Responsable', lead.owner?.name ?? '—'],
    ['Registrado', formatDateTime(lead.created_at)],
    [
      'Autorización de datos',
      `Del ${formatDate(lead.consent.granted_on)} · ${String(lead.consent.purposes.length)} finalidad(es)`,
    ],
  ];
  if (lead.discard_reason !== null) {
    facts.push([
      'Motivo del descarte',
      lead.discard_note === null
        ? lead.discard_reason.label
        : `${lead.discard_reason.label}: ${lead.discard_note}`,
    ]);
  }
  if (lead.opportunity !== null) {
    const { id, code } = lead.opportunity;
    facts.push(['Oportunidad', factLink(CRM_PATHS.opportunity(id), code)]);
  }
  return facts;
}

/** Lo que recorre un prospecto; descartado se sale del camino. */
const LEAD_PATH = ['new', 'qualified', 'converted'] as const;

function tabsOf(lead: LeadDetail): readonly SectionTab[] {
  const open = lead.status === 'new' || lead.status === 'qualified';
  return [
    {
      id: 'datos',
      label: 'Datos',
      content: () => (
        <div className="flex flex-col gap-5">
          <HighlightCard title="Qué necesita">
            <p className="whitespace-pre-line">{lead.need}</p>
          </HighlightCard>
          <FactsCard title="Datos del prospecto" facts={factsOf(lead)} />
        </div>
      ),
    },
    {
      id: 'actividades',
      label: 'Actividades',
      content: () => (
        <ActivitiesPanel target={{ leadId: lead.id, opportunityId: null }} open={open} />
      ),
    },
  ];
}

function Detail({ lead }: { readonly lead: LeadDetail }): JSX.Element {
  return (
    <>
      <PageHeader
        eyebrow={<BackToList href={CRM_PATHS.leads} label="Volver a Prospectos" />}
        title={lead.person.name}
        description={`Prospecto ${lead.code}`}
        status={<Badge tone={LEAD_STATUS_TONES[lead.status]}>{LEAD_STATUSES[lead.status]}</Badge>}
      />
      <RecordState>
        <RecordPath path={LEAD_PATH} labels={LEAD_STATUSES} status={lead.status} />
        <LeadActions lead={lead} />
      </RecordState>
      <SectionTabs label={`Ficha de ${lead.person.name}`} tabs={tabsOf(lead)} />
    </>
  );
}

export function LeadDetailPanel({ id }: { readonly id: string }): JSX.Element {
  const lead = useLead(id);
  return (
    <div className="flex flex-col gap-5">
      <QueryState query={lead} loadingLabel="Cargando la ficha del prospecto">
        {(data) => <Detail lead={data} />}
      </QueryState>
    </div>
  );
}
