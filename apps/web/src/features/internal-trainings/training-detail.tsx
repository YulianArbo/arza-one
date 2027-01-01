'use client';

import {
  cancelTrainingSchema,
  hrCreatedResponseSchema,
  internalTrainingDetailSchema,
  MIN_TRAINING_QUESTIONS,
  trainingAudienceOptionsSchema,
  type InternalTrainingDetail,
} from '@arza/contracts';
import { Button, PageHeader, ProgressPath } from '@arza/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { NewRecord } from '../finance/ledger-ui';
import { HrBlock, RowActions } from '../hr/hr-block';
import { HrActionButton, HrDialogForm } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { LOAD_PATH, TRAININGS } from './training-access';
import { TrainingFollowUp } from './training-follow-up';
import { TrainingForm } from './training-form';
import { canChange, TrainingMaterials } from './training-materials';
import { audienceText, peopleText, StageBadge, TrainingFacts } from './training-parts';
import { TrainingQuiz } from './training-quiz';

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

/** La forma de corregir un cuestionario publicado: otro borrador con los mismos datos. */
function CopyTraining({ training }: TrainingProps): JSX.Element | null {
  const api = useApiClient();
  const router = useRouter();
  const [key] = useState(() => crypto.randomUUID());
  if (!training.is_owner || training.stage === 'draft') return null;
  return (
    <HrActionButton
      label="Cargar otra a partir de esta"
      pendingLabel="Copiando…"
      run={async (csrfToken) => {
        const { id } = await api.post(`${TRAININGS}/${training.id}/actions/copy`, {
          body: {},
          csrfToken,
          idempotencyKey: key,
          schema: hrCreatedResponseSchema,
        });
        router.push(`${LOAD_PATH}/${id}`);
      }}
      confirm={{
        title: `Cargar otra a partir de ${training.title}`,
        description:
          'Queda en borrador, con el mismo material, preguntas y reglas. No trae personas ni notas. Revise el plazo o la fecha antes de publicar.',
        confirmLabel: 'Sí, crear el borrador',
      }}
    />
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
      <TrainingQuiz training={training} />
      {isDraft ? <Publish training={training} /> : null}
      <RowActions>
        <CopyTraining training={training} />
        <CancelTraining training={training} />
      </RowActions>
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
