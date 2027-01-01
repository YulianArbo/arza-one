'use client';

import {
  internalTrainingListResponseSchema,
  trainingAudienceOptionsSchema,
  trainingAreasResponseSchema,
  trainingPeopleResponseSchema,
  type InternalTraining,
  type TrainingAreas,
  type TrainingAudienceOptions,
  type TrainingPeople,
} from '@arza/contracts';
import { Badge, Button, EmptyState, PageHeader, SectionTabs } from '@arza/ui';
import { Network } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { ApiError } from '../../lib/api/api-error';
import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { NewRecord } from '../finance/ledger-ui';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { useHrQuery } from '../hr/hr-queries';
import { LOAD_PATH, TRAININGS } from './training-access';
import { TrainingForm } from './training-form';
import { ReportLink } from './training-links';
import {
  audienceText,
  ownerText,
  peopleText,
  ProgressBadge,
  StageBadge,
  TrainingFacts,
  whenText,
} from './training-parts';

// Mi espacio › Capacitaciones internas (B53): lo que cargó cada jefe o área y cómo va su gente.

/** «3 de 8 terminaron»; en borrador, a cuántas personas les llegaría. */
function advanceOf({ stage, figures }: InternalTraining): string {
  if (stage === 'draft') return `Les llegaría a ${peopleText(figures.people)}`;
  return `${String(figures.approved)} de ${String(figures.people)} terminaron`;
}

export function OpenTraining(props: {
  readonly training: InternalTraining;
  readonly label: string;
}): JSX.Element {
  const { training, label } = props;
  return (
    <Button asChild size="sm">
      <Link href={`${LOAD_PATH}/${training.id}`} aria-label={`${label}: ${training.title}`}>
        <ActionIcon label={label} />
        {label}
      </Link>
    </Button>
  );
}

function ownRow(training: InternalTraining): HrRow {
  return {
    title: training.title,
    detail: `${audienceText(training)} · ${whenText(training)} · ${advanceOf(training)}`,
    status: <StageBadge stage={training.stage} />,
    mark: String(training.version),
    content: (
      <div className="flex flex-col gap-4">
        <TrainingFacts training={training} />
        <RowActions>
          <OpenTraining
            training={training}
            label={training.stage === 'draft' ? 'Continuar borrador' : 'Abrir seguimiento'}
          />
          <ReportLink training={training} />
        </RowActions>
      </div>
    ),
  };
}

function Loaded({ options }: { readonly options: TrainingAudienceOptions }): JSX.Element {
  const query = useHrQuery(TRAININGS, internalTrainingListResponseSchema);
  return (
    <HrBlock
      id="cargadas"
      title="Las que usted cargó"
      action={
        <NewRecord
          allowed
          label="Cargar capacitación"
          title="Cargar una capacitación"
          description="Queda en borrador: nadie más la ve hasta que la publique."
        >
          {(close) => <TrainingForm options={options} onDone={close} />}
        </NewRecord>
      }
    >
      <QueryState query={query} loadingLabel="Cargando sus capacitaciones">
        {({ data }) => (
          <HrRows
            label="Las que usted cargó"
            items={data.filter((training) => training.is_owner)}
            empty="Aún no ha cargado capacitaciones."
            keyOf={({ id }) => id}
            rowOf={ownRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function PersonTrainings({ person }: { readonly person: TrainingPeople[number] }): JSX.Element {
  return (
    <ul className="flex flex-col gap-3">
      {person.trainings.map(({ id, title, owner, status, score }) => (
        <li key={id} className="flex flex-wrap items-center justify-between gap-2">
          <span className="wrap-anywhere">
            {title} · La cargó {owner.name}
          </span>
          <span className="flex flex-wrap gap-2">
            {score === null ? null : <Badge>{`Nota: ${String(score)} %`}</Badge>}
            <ProgressBadge status={status} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function personRow(person: TrainingPeople[number]): HrRow {
  const { trainings } = person;
  const done = trainings.filter(({ status }) => status === 'approved').length;
  return {
    title: person.employee.name,
    detail: `${person.position} · ${person.area}`,
    status: (
      <Badge tone={done === trainings.length ? 'success' : 'info'}>
        {trainings.length === 0
          ? 'Sin capacitaciones'
          : `${String(done)} de ${String(trainings.length)} terminadas`}
      </Badge>
    ),
    content: trainings.length === 0 ? null : <PersonTrainings person={person} />,
  };
}

function ByPerson(): JSX.Element {
  const query = useHrQuery(`${TRAININGS}/people`, trainingPeopleResponseSchema);
  return (
    <HrBlock id="por-persona" title="Por persona">
      <HrNote>
        Lo que cargó usted, lo que cargaron los jefes de su línea y lo general de la compañía. La
        nota solo aparece en lo que cargó usted.
      </HrNote>
      <QueryState query={query} loadingLabel="Cargando a su gente">
        {({ data }) => (
          <HrRows
            label="Personas de su equipo"
            items={data}
            empty="No tiene personas activas en su equipo."
            keyOf={({ employee }) => employee.id}
            rowOf={personRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function areaRow({ area, people, assigned, approved }: TrainingAreas[number]): HrRow {
  return {
    title: area.name,
    detail: peopleText(people),
    status: (
      <Badge tone={assigned > 0 && approved === assigned ? 'success' : 'info'}>
        {assigned === 0
          ? 'Sin capacitaciones'
          : `${String(approved)} de ${String(assigned)} terminadas`}
      </Badge>
    ),
  };
}

function ByArea(): JSX.Element {
  const query = useHrQuery(`${TRAININGS}/areas`, trainingAreasResponseSchema);
  return (
    <HrBlock id="por-area" title="Por área">
      <HrNote>Solo las que van a toda la compañía. Se cuenta una por cada persona.</HrNote>
      <QueryState query={query} loadingLabel="Cargando las áreas">
        {({ data }) => (
          <HrRows
            label="Áreas"
            items={data}
            empty="No hay áreas con personas activas."
            keyOf={({ area }) => area.id}
            rowOf={areaRow}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}

function Tabs({ options }: { readonly options: TrainingAudienceOptions }): JSX.Element {
  return (
    <SectionTabs
      label="Capacitaciones internas"
      tabs={[
        { id: 'cargadas', label: 'Cargadas', content: () => <Loaded options={options} /> },
        ...(options.team === null
          ? []
          : [{ id: 'personas', label: 'Por persona', content: () => <ByPerson /> }]),
        ...(options.company === null
          ? []
          : [{ id: 'areas', label: 'Por área', content: () => <ByArea /> }]),
      ]}
    />
  );
}

export function TrainingLoads(): JSX.Element {
  const options = useHrQuery(`${TRAININGS}/audience`, trainingAudienceOptionsSchema);
  const denied = options.error instanceof ApiError && options.error.isForbidden;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Capacitaciones internas"
        description="Cargue capacitaciones para su gente y vea cómo van."
      />
      {denied ? (
        <EmptyState
          icon={<Network />}
          title="No tiene a quién cargarle capacitaciones"
          description="Las cargan quienes tienen equipo en el organigrama y las áreas autorizadas para toda la compañía."
        />
      ) : (
        <QueryState query={options} loadingLabel="Cargando a quién le puede llegar">
          {(data) => <Tabs options={data} />}
        </QueryState>
      )}
    </div>
  );
}

/** Una fila para Talento Humano: con quién la cargó. */
export function managedRow(training: InternalTraining, actions: JSX.Element): HrRow {
  return {
    title: training.title,
    detail: `${ownerText(training)} · ${audienceText(training)} · ${advanceOf(training)}`,
    status: <StageBadge stage={training.stage} />,
    mark: String(training.version),
    content: (
      <div className="flex flex-col gap-4">
        <TrainingFacts training={training} />
        {actions}
      </div>
    ),
  };
}
