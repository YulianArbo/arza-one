'use client';

import {
  REVIEW_INPUTS,
  REVIEW_STATUSES,
  managementReviewSchema,
  type ManagementReview,
  type ReviewInput,
} from '@arza/contracts';
import { Badge, PageHeader, SectionTabs, type SectionTab } from '@arza/ui';
import type { JSX } from 'react';

import { BackToList, RecordPath, RecordState } from '../../components/record-parts';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { FactsCard, type Fact } from '../crm/crm-facts';
import { HrBlock, HrRows, type HrRow } from '../hr/hr-block';
import { useQmsQuery } from './quality-queries';
import { REVIEW_TONE } from './quality-reviews';
import { AddDecision, CommentInput, EditConclusions, ReviewSteps } from './review-steps';

// El acta de revisión por la dirección (B39; RE-SGC-007): entradas precargadas con su comentario,
// conclusiones, decisiones con responsable y fecha y, al aprobarse, la acción de cada decisión.

function InputSection(props: {
  readonly review: ManagementReview;
  readonly input: ReviewInput;
}): JSX.Element {
  const { input } = props;
  const manual = REVIEW_INPUTS[input.key].manual;
  return (
    <HrBlock
      id={`entrada-${input.key}`}
      title={input.title}
      card
      action={<CommentInput review={props.review} inputKey={input.key} comment={input.comment} />}
    >
      {input.lines.length === 0 ? (
        <p className="text-muted-foreground">
          {manual
            ? 'La plataforma no tiene este dato: escríbalo en el comentario.'
            : 'Pulse «Precargar entradas» para traer las cifras del periodo.'}
        </p>
      ) : (
        <ul className="list-disc space-y-1 pl-5">
          {input.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {input.comment === null ? null : <p>{input.comment}</p>}
    </HrBlock>
  );
}

function decisionRow(item: ManagementReview['decisions'][number]): HrRow {
  return {
    title: item.description,
    detail: `${item.responsible.name} · ${formatDate(item.due_on)}`,
    status: item.action === null ? null : <Badge tone="info">Acción {item.action.code}</Badge>,
  };
}

function Decisions({ review }: { readonly review: ManagementReview }): JSX.Element {
  return (
    <HrBlock id="decisiones" title="Decisiones y acciones" action={<AddDecision review={review} />}>
      <HrRows
        label="Decisiones y acciones"
        items={review.decisions}
        empty="Aún no hay decisiones."
        keyOf={(item) => `${item.description}-${item.due_on}`}
        rowOf={decisionRow}
      />
    </HrBlock>
  );
}

function tabsOf(review: ManagementReview): SectionTab[] {
  return [
    {
      id: 'entradas',
      label: 'Entradas de la revisión',
      content: () => (
        <div className="flex flex-col gap-5">
          {review.inputs.map((input) => (
            <InputSection key={input.key} review={review} input={input} />
          ))}
        </div>
      ),
    },
    {
      id: 'conclusiones',
      label: 'Conclusiones',
      content: () => (
        <HrBlock
          id="conclusiones"
          title="Conclusiones"
          card
          action={<EditConclusions review={review} />}
        >
          <p>{review.conclusions ?? 'Aún no hay conclusiones.'}</p>
        </HrBlock>
      ),
    },
    { id: 'decisiones', label: 'Decisiones', content: () => <Decisions review={review} /> },
  ];
}

function facts(review: ManagementReview): Fact[] {
  const found: Fact[] = [['Asistentes', review.attendees]];
  if (review.approved_by !== null && review.approved_on !== null) {
    found.push(['Aprobó', `${review.approved_by.name} el ${formatDate(review.approved_on)}`]);
  }
  return found;
}

const PATH = ['draft', 'submitted', 'approved'] as const;

function Review({ review }: { readonly review: ManagementReview }): JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={`Acta ${review.code}`}
        description={`Periodo del ${formatDate(review.period_from)} al ${formatDate(review.period_to)} · reunión el ${formatDate(review.meeting_on)}`}
        status={<Badge tone={REVIEW_TONE[review.status]}>{REVIEW_STATUSES[review.status]}</Badge>}
        eyebrow={<BackToList href="/app/calidad/revision-direccion" label="Volver a las actas" />}
      />
      <RecordState>
        <RecordPath path={PATH} labels={REVIEW_STATUSES} status={review.status} />
        {review.return_reason === null || review.status !== 'draft' ? null : (
          <p role="status">La Dirección la devolvió: {review.return_reason}</p>
        )}
        <ReviewSteps review={review} />
      </RecordState>
      <FactsCard title="Datos del acta" facts={facts(review)} />
      <SectionTabs label="Secciones del acta" tabs={tabsOf(review)} />
    </div>
  );
}

export function QualityReviewDetail({ id }: { readonly id: string }): JSX.Element {
  const query = useQmsQuery(`/v1/qms/management-reviews/${id}`, managementReviewSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando el acta">
      {(review) => <Review review={review} />}
    </QueryState>
  );
}
