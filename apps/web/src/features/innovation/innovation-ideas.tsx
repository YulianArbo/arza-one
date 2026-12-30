'use client';

import {
  IDEA_STAGES,
  VIABILITY_CONCEPTS,
  ideaListResponseSchema,
  innCodeResponseSchema,
  saveIdeaSchema,
  type Idea,
  type IdeaStage,
} from '@arza/contracts';
import { Badge, FactList, PageHeader, type Fact } from '@arza/ui';
import type { JSX, ReactNode } from 'react';

import { RecordPath } from '../../components/record-parts';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm, orNull } from '../hr/hr-dialog';
import type { HrField } from '../hr/hr-form';
import { usePermissions } from '../session/permissions';
import { IdeaSteps } from './idea-steps';
import { INN_REFRESH, useInnQuery } from './innovation-queries';

// Banco de ideas (B40, ficha 17.16; FT-INN-005): todo colaborador propone; Calidad y la Dirección
// evalúan con el FT-INN-003 y deciden.

const STAGE_TONE: Readonly<Record<IdeaStage, 'info' | 'warning' | 'success' | 'neutral'>> = {
  registered: 'info',
  evaluating: 'warning',
  approved: 'success',
  in_development: 'info',
  implemented: 'success',
  archived: 'neutral',
};

function ideaFields(idea?: Idea): HrField[] {
  return [
    { key: 'title', label: 'Nombre corto de la idea', value: idea?.title ?? '' },
    {
      key: 'description',
      label: 'Qué problema resuelve y qué propone',
      help: 'Cuente qué pasa hoy, a quién afecta y qué cambiaría con su idea.',
      value: idea?.description ?? '',
    },
    {
      key: 'expected_benefit',
      label: 'Beneficio esperado (opcional)',
      value: idea?.expected_benefit ?? '',
    },
  ];
}

function ideaBody(values: Record<string, string>) {
  return {
    title: values['title'],
    description: values['description'],
    expected_benefit: orNull(values['expected_benefit']),
  };
}

/** Proponer una idea nueva, o corregir la propia mientras sigue inscrita. */
export function IdeaForm({ idea }: { readonly idea?: Idea }): JSX.Element | null {
  const api = useApiClient();
  const { can } = usePermissions();
  const editing = idea !== undefined;
  return (
    <HrDialogForm
      allowed={can('inn.idea.create') && (!editing || idea.stage === 'registered')}
      label={editing ? 'Corregir' : 'Proponer una idea'}
      title={editing ? `Corregir ${idea.code}` : 'Proponer una idea'}
      description="Cuente qué problema resuelve y qué propone. Calidad o la Dirección la evaluarán."
      fields={ideaFields(idea)}
      schema={saveIdeaSchema}
      prepare={ideaBody}
      run={(body, csrfToken) =>
        editing
          ? api.patch(`/v1/innovation/ideas/${idea.id}`, { body, csrfToken, version: idea.version })
          : api.post('/v1/innovation/ideas', { body, csrfToken, schema: innCodeResponseSchema })
      }
      submitLabel={editing ? 'Guardar' : 'Proponer'}
      refresh={INN_REFRESH}
    />
  );
}

function ideaFacts(idea: Idea): Fact[] {
  const { viability } = idea;
  const facts: Fact[] = [{ label: 'Qué propone', value: idea.description }];
  if (viability !== null) {
    const record = viability.record_code === null ? '' : ` · ${viability.record_code}`;
    facts.push({
      label: 'Viabilidad',
      value: `${String(viability.total)} de 25 · ${VIABILITY_CONCEPTS[viability.concept]}${record}`,
    });
  }
  if (idea.decision_note !== null) facts.push({ label: 'Decisión', value: idea.decision_note });
  return facts;
}

/** Lo que recorre una idea; archivada se sale del camino. */
const PATH = ['registered', 'evaluating', 'approved', 'in_development', 'implemented'] as const;

/** La idea como fila; `actions`, lo que se puede hacer con ella en esa pantalla. */
export function ideaRow(idea: Idea, actions: ReactNode): HrRow {
  const evaluator = idea.evaluator === null ? '' : ` · evalúa ${idea.evaluator.name}`;
  return {
    code: idea.code,
    title: idea.title,
    detail: `Propuso ${idea.proposer.name} el ${formatDate(idea.proposed_on)}${evaluator}`,
    status: <Badge tone={STAGE_TONE[idea.stage]}>{IDEA_STAGES[idea.stage]}</Badge>,
    mark: String(idea.version),
    content: (
      <>
        <RecordPath path={PATH} labels={IDEA_STAGES} status={idea.stage} />
        <FactList facts={ideaFacts(idea)} />
        <RowActions>{actions}</RowActions>
      </>
    ),
  };
}

export function InnovationIdeas(): JSX.Element {
  const query = useInnQuery('/v1/innovation/ideas', ideaListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Banco de ideas"
        description="Inscrita → en evaluación → aprobada → en desarrollo → implementada, o archivada. Nadie evalúa ni decide su propia idea."
      />
      <div>
        <IdeaForm />
      </div>
      <HrBlock id="ideas" title="Ideas, de la más reciente a la más antigua">
        <QueryState query={query} loadingLabel="Cargando el banco de ideas">
          {({ data }) => (
            <HrRows
              label="Banco de ideas"
              items={data}
              empty="Aún no hay ideas inscritas."
              keyOf={(item) => item.id}
              rowOf={(item) => ideaRow(item, <IdeaSteps idea={item} />)}
            />
          )}
        </QueryState>
      </HrBlock>
    </div>
  );
}
