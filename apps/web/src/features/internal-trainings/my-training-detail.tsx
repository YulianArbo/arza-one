'use client';

import {
  openedMaterialResponseSchema,
  ownInternalTrainingDetailSchema,
  type OpenedMaterial,
  type OwnInternalTrainingDetail,
} from '@arza/contracts';
import { Badge, Button, PageHeader } from '@arza/ui';
import Link from 'next/link';
import { useRef, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { ActionIcon } from '../../lib/ui/action-icon';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote } from '../hr/hr-block';
import { useHrAction, useHrQuery } from '../hr/hr-queries';
import { MY_TRAININGS, OWN_PATH } from './training-access';
import { ProgressBadge, scoreText, StageBadge, TrainingFacts } from './training-parts';

// Una capacitación para quien la recibe (B53): sus datos, su material y qué le falta. Abrir un
// material queda registrado en el servidor.

type Training = OwnInternalTrainingDetail;
type Material = Training['materials'][number];

/**
 * Un enlace se abre en otra pestaña. La pestaña se pide con el clic, porque el navegador bloquea las
 * que se abren después de esperar al servidor; un archivo se descarga sin salir de la pantalla.
 */
function useOpenMaterial(training: Training, material: Material) {
  const api = useApiClient();
  const tab = useRef<Window | null>(null);
  const open = useHrAction<undefined, OpenedMaterial>(
    async (_args, csrfToken) => {
      try {
        return await api.post(
          `${MY_TRAININGS}/${training.id}/materials/${material.id}/actions/open`,
          { body: {}, csrfToken, schema: openedMaterialResponseSchema },
        );
      } catch (error) {
        tab.current?.close();
        throw error;
      }
    },
    ({ url }) => {
      if (tab.current === null) window.open(url, '_self');
      else tab.current.location.replace(url);
    },
  );
  const start = (): void => {
    tab.current = material.kind === 'link' ? window.open('', '_blank') : null;
    // La página externa no puede manejar esta pestaña.
    if (tab.current !== null) tab.current.opener = null;
    open.execute(undefined);
  };
  return { open, start };
}

function MaterialRow(props: {
  readonly training: Training;
  readonly material: Material;
}): JSX.Element {
  const { training, material } = props;
  const { open, start } = useOpenMaterial(training, material);
  const isLink = material.kind === 'link';
  const label = open.pending ? 'Abriendo…' : 'Abrir';
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b py-3 last:border-b-0">
      <div className="flex min-w-0 flex-col">
        <span className="font-medium wrap-anywhere">{material.title}</span>
        <span className="text-[0.8125rem] text-muted-foreground">
          {isLink ? 'Enlace, se abre en otra pestaña' : 'Archivo'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {material.opened ? <Badge tone="success">Abierto</Badge> : null}
        {training.stage === 'cancelled' ? null : (
          <Button
            type="button"
            variant="outline"
            disabled={open.pending}
            aria-label={`${label} ${material.title}${isLink ? ', se abre en otra pestaña' : ''}`}
            onClick={start}
          >
            {label}
          </Button>
        )}
      </div>
      {open.error === null ? null : <FormError error={open.error} />}
      {open.dialog}
    </li>
  );
}

/** Qué le falta a la persona, dicho en una frase. */
function nextStep(training: Training): string {
  const { stage, status, modality, attended, quiz_ready: ready } = training;
  if (stage === 'cancelled') return 'Se canceló: no tiene que hacer nada.';
  if (status === 'approved') return 'Ya terminó esta capacitación.';
  if (stage === 'closed') return 'Se cerró sin que la terminara. Todavía puede ver el material.';
  if (ready) return 'Ya puede responder el cuestionario. La termina cuando lo aprueba.';
  if (modality === 'self_paced') return 'Abra todo el material para activar el cuestionario.';
  return attended === false
    ? 'Quedó registrado que no asistió. Si es un error, hable con quien la cargó.'
    : 'Asista a la sesión. El cuestionario se activa cuando registren su asistencia.';
}

function OwnTraining({ training }: { readonly training: Training }): JSX.Element {
  const score = scoreText(training);
  const { stage } = training;
  return (
    <>
      <PageHeader
        title={training.title}
        status={
          <span className="flex flex-wrap gap-2">
            {stage === 'cancelled' ? (
              <StageBadge stage={stage} />
            ) : (
              <ProgressBadge status={training.status} />
            )}
            {training.overdue ? <Badge tone="destructive">Vencida</Badge> : null}
          </span>
        }
      />
      <HrBlock id="que-sigue" title="Qué sigue" card>
        <p role="status">{nextStep(training)}</p>
        {score === null ? null : <p className="font-semibold">{score}</p>}
        {training.quiz_ready && training.status !== 'approved' ? (
          <HrNote>El cuestionario estará disponible pronto en esta pantalla.</HrNote>
        ) : null}
      </HrBlock>
      <HrBlock id="material" title="Material">
        <ul aria-label="Material">
          {training.materials.map((material) => (
            <MaterialRow key={material.id} training={training} material={material} />
          ))}
        </ul>
      </HrBlock>
      <HrBlock id="datos" title="Datos" card>
        <TrainingFacts training={training} />
      </HrBlock>
    </>
  );
}

export function MyTrainingDetail({ id }: { readonly id: string }): JSX.Element {
  const query = useHrQuery(`${MY_TRAININGS}/${id}`, ownInternalTrainingDetailSchema);
  return (
    <div className="arza-touch flex flex-col gap-8">
      <QueryState query={query} loadingLabel="Cargando la capacitación">
        {(training) => <OwnTraining training={training} />}
      </QueryState>
      <Button asChild variant="outline" className="self-start">
        <Link href={OWN_PATH}>
          <ActionIcon label="Volver" />
          Volver a Mis capacitaciones
        </Link>
      </Button>
    </div>
  );
}
