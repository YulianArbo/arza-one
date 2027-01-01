'use client';

import {
  cancelTrainingSchema,
  internalTrainingDetailSchema,
  MIN_TRAINING_QUESTIONS,
  trainingAudienceOptionsSchema,
  type InternalTrainingDetail,
} from '@arza/contracts';
import { Button, PageHeader, ProgressPath } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { NewRecord } from '../finance/ledger-ui';
import { HrBlock, HrNote } from '../hr/hr-block';
import { HrActionButton, HrDialogForm } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { LOAD_PATH, TRAININGS } from './training-access';
import { TrainingFollowUp } from './training-follow-up';
import { TrainingForm } from './training-form';
import { canChange, TrainingMaterials } from './training-materials';
import { audienceText, peopleText, StageBadge, TrainingFacts } from './training-parts';

// Una capacitación interna para quien la carga (B53): en borrador, sus tres pasos; publicada, el
// seguimiento. Talento Humano la consulta y la puede cerrar.

const STEPS = ['Datos y material', 'Cuestionario', 'Publicar'] as const;

interface TrainingProps {
  readonly training: InternalTrainingDetail;
}

const needsQuestions = ({ questions }: InternalTrainingDetail) =>
  questions < MIN_TRAINING_QUESTIONS;

function stepOf(training: InternalTrainingDetail): 0 | 1 | 2 {
  if (training.materials.length === 0) return 0;
  return needsQuestions(training) ? 1 : 2;
}

function EditTraining({ training }: TrainingProps): JSX.Element | null {
  const allowed = canChange(training);
  const options = useHrQuery(`${TRAININGS}/audience`, trainingAudienceOptionsSchema, allowed);
  const { data } = options;
  if (!allowed || data === undefined) return null;
  return (
    <NewRecord
      allowed
      variant="outline"
      label="Editar"
      ariaLabel={`Editar ${training.title}`}
      title={`Editar ${training.title}`}
      description={
        training.stage === 'draft'
          ? 'Mientras sea borrador, solo la ve usted.'
          : 'Ya está publicada: el cambio se ve de una vez. El cuestionario y la forma de hacerla no cambian.'
      }
    >
      {(close) => <TrainingForm options={data} training={training} onDone={close} />}
    </NewRecord>
  );
}

function CancelTraining({ training }: TrainingProps): JSX.Element {
  const api = useApiClient();
  const { id, title, version } = training;
  return (
    <HrDialogForm
      allowed={canChange(training)}
      variant="outline"
      label="Cancelar capacitación"
      title={`Cancelar ${title}`}
      description="No se puede deshacer. Lo que alguien ya hizo queda guardado."
      fields={[{ key: 'reason', label: 'Motivo', type: 'textarea' }]}
      schema={cancelTrainingSchema}
      run={(body, csrfToken) =>
        api.post(`${TRAININGS}/${id}/actions/cancel`, { body, csrfToken, version })
      }
      submitLabel="Cancelar capacitación"
    />
  );
}

function Quiz({ training }: TrainingProps): JSX.Element {
  if (training.stage !== 'draft') {
    return (
      <HrBlock id="cuestionario" title="Cuestionario">
        <p>Tiene {String(training.questions)} preguntas. Una vez publicado, no cambia.</p>
      </HrBlock>
    );
  }
  return (
    <HrBlock id="cuestionario" title="Cuestionario">
      <p>
        Lleva {String(training.questions)} de {String(MIN_TRAINING_QUESTIONS)} preguntas, el mínimo
        para publicar.
      </p>
      <HrNote>Disponible pronto: aquí va a escribir las preguntas y las reglas.</HrNote>
    </HrBlock>
  );
}

function Publish({ training }: TrainingProps): JSX.Element {
  const api = useApiClient();
  const { id, title, version, figures } = training;
  const missing = [
    ...(training.materials.length === 0 ? ['agregar el material'] : []),
    ...(needsQuestions(training) ? ['completar el cuestionario'] : []),
    ...(figures.people === 0 ? ['escoger a quién le llega: hoy no le llega a nadie'] : []),
  ];
  return (
    <HrBlock id="publicar" title="Publicar">
      <p>
        Le llega a <strong>{peopleText(figures.people)}</strong>: {audienceText(training)}.
      </p>
      {missing.length === 0 ? (
        <HrActionButton
          variant="primary"
          label="Publicar capacitación"
          pendingLabel="Publicando…"
          run={(csrfToken) =>
            api.post(`${TRAININGS}/${id}/actions/publish`, { body: {}, csrfToken, version })
          }
          confirm={{
            title: `Publicar ${title}`,
            description: `Le llega a ${peopleText(figures.people)}, con un aviso. Después no cambian el cuestionario ni la forma de hacerla.`,
            confirmLabel: 'Sí, publicar',
          }}
        />
      ) : (
        <p>Para publicar falta {missing.join('; ')}.</p>
      )}
    </HrBlock>
  );
}

function Data({ training }: TrainingProps): JSX.Element {
  return (
    <HrBlock id="datos" title="Datos" card action={<EditTraining training={training} />}>
      <TrainingFacts
        training={training}
        extra={[
          { label: 'Para quién', value: audienceText(training) },
          { label: 'Cuenta para SST', value: training.counts_for_sst ? 'Sí' : 'No' },
        ]}
      />
      {training.cancel_reason === null ? null : (
        <p>
          <strong>Motivo de la cancelación:</strong> {training.cancel_reason}
        </p>
      )}
    </HrBlock>
  );
}

function Training({ training }: TrainingProps): JSX.Element {
  const isDraft = training.stage === 'draft';
  const step = stepOf(training);
  return (
    <>
      <PageHeader title={training.title} status={<StageBadge stage={training.stage} />} />
      {isDraft ? <ProgressPath steps={STEPS} status={STEPS[step]} current={step} /> : null}
      {isDraft ? null : <TrainingFollowUp training={training} />}
      <Data training={training} />
      <TrainingMaterials training={training} />
      <Quiz training={training} />
      {isDraft ? <Publish training={training} /> : null}
      <CancelTraining training={training} />
    </>
  );
}

export function TrainingDetail({ id }: { readonly id: string }): JSX.Element {
  const query = useHrQuery(`${TRAININGS}/${id}`, internalTrainingDetailSchema);
  return (
    <div className="flex flex-col gap-8">
      <QueryState query={query} loadingLabel="Cargando la capacitación">
        {(training) => <Training training={training} />}
      </QueryState>
      <Button asChild variant="outline" className="self-start">
        <Link href={LOAD_PATH}>
          <ActionIcon label="Volver" />
          Volver a Capacitaciones internas
        </Link>
      </Button>
    </div>
  );
}
