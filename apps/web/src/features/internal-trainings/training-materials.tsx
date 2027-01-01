'use client';

import {
  addTrainingMaterialSchema,
  hrCreatedResponseSchema,
  MAX_TRAINING_MATERIALS,
  type InternalTrainingDetail,
} from '@arza/contracts';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { SupportButton } from '../files/support-button';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton, HrDialogForm, orNull } from '../hr/hr-dialog';
import { OutsideLink } from '../wellbeing/wellbeing-parts';
import { TRAININGS } from './training-access';

// Material de una capacitación interna (B53): archivos o enlaces. Publicada, siempre queda al menos
// uno.

const MATERIAL_TYPES =
  'application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

type Material = InternalTrainingDetail['materials'][number];

const materialsOf = ({ id }: InternalTrainingDetail) => `${TRAININGS}/${id}/materials`;

export function canChange(training: InternalTrainingDetail): boolean {
  return training.is_owner && (training.stage === 'draft' || training.stage === 'published');
}

function AddMaterial({ training }: { readonly training: InternalTrainingDetail }): JSX.Element {
  const api = useApiClient();
  const first = training.materials.length === 0;
  return (
    <HrDialogForm
      allowed={canChange(training) && training.materials.length < MAX_TRAINING_MATERIALS}
      variant={first ? 'primary' : 'outline'}
      label="Agregar material"
      title="Agregar material"
      description="Adjunte un archivo o escriba un enlace, uno de los dos."
      fields={[
        { key: 'title', label: 'Nombre del material' },
        {
          key: 'url',
          label: 'Enlace de video o página (opcional)',
          hint: 'Completo, que empiece por https://. Se abre en otra pestaña.',
        },
      ]}
      attachment={{
        key: 'file_id',
        label: 'Archivo: PDF, imagen, Word o Excel (opcional)',
        accept: MATERIAL_TYPES,
      }}
      schema={addTrainingMaterialSchema}
      prepare={(values) => ({ title: values['title'], url: orNull(values['url']) })}
      run={(body, csrfToken) =>
        api.post(materialsOf(training), {
          body,
          csrfToken,
          version: training.version,
          schema: hrCreatedResponseSchema,
        })
      }
      submitLabel="Agregar"
    />
  );
}

function RemoveMaterial(props: {
  readonly training: InternalTrainingDetail;
  readonly material: Material;
}): JSX.Element | null {
  const api = useApiClient();
  const { training, material } = props;
  const isLast = training.stage === 'published' && training.materials.length === 1;
  if (!canChange(training) || isLast) return null;
  return (
    <HrActionButton
      label="Quitar"
      pendingLabel="Quitando…"
      ariaLabel={`Quitar ${material.title}`}
      run={(csrfToken) =>
        api.delete(`${materialsOf(training)}/${material.id}`, {
          csrfToken,
          version: training.version,
        })
      }
      confirm={{
        title: `Quitar ${material.title}`,
        description: 'Las personas dejan de ver este material.',
        confirmLabel: 'Sí, quitar',
      }}
    />
  );
}

function materialRow(training: InternalTrainingDetail, material: Material): HrRow {
  return {
    title: material.title,
    detail: material.kind === 'link' ? 'Enlace' : 'Archivo',
    content: (
      <RowActions>
        {material.url === null ? (
          <SupportButton
            path={`${materialsOf(training)}/${material.id}`}
            label="Abrir archivo"
            context={material.title}
          />
        ) : (
          <OutsideLink href={material.url} label="Abrir enlace" context={material.title} />
        )}
        <RemoveMaterial training={training} material={material} />
      </RowActions>
    ),
  };
}

export function TrainingMaterials(props: {
  readonly training: InternalTrainingDetail;
}): JSX.Element {
  const { training } = props;
  return (
    <HrBlock id="material" title="Material" action={<AddMaterial training={training} />}>
      <HrNote>Es obligatorio: al menos un archivo o un enlace.</HrNote>
      <HrRows
        label="Material"
        items={training.materials}
        empty="Aún no hay material."
        keyOf={({ id }) => id}
        rowOf={(material) => materialRow(training, material)}
      />
    </HrBlock>
  );
}
