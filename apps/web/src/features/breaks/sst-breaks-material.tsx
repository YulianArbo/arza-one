'use client';

import {
  BREAK_MATERIAL_STATUS,
  BREAK_POSTURES,
  BREAK_TYPES_CATALOG,
  catalogDetailResponseSchema,
  managedBreakMaterialListResponseSchema,
  saveBreakMaterialSchema,
  type BreakStep,
  type ManagedBreakMaterial,
  type SaveBreakMaterial,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { NewRecord } from '../finance/ledger-ui';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrActionButton, optionsOf, orNull } from '../hr/hr-dialog';
import { HrForm, type HrField } from '../hr/hr-form';
import { CheckboxField } from '../organization/record-dialog';
import { useSstQuery } from '../sst/sst-queries';
import { MaterialLinks } from './material-links';
import { MaterialBody, materialSummary } from './my-breaks-choose';
import { StepsEditor } from './steps-editor';

// Material de las pausas (B53): se crea en borrador, se publica para que lo vean los colaboradores
// y se retira sin borrar lo que ya quedó registrado.

const MATERIALS = '/v1/sst/breaks/materials';

interface Option {
  readonly value: string;
  readonly label: string;
}

function useBreakTypes(): Option[] {
  const query = useSstQuery(`/v1/catalogs/${BREAK_TYPES_CATALOG}`, catalogDetailResponseSchema);
  return (query.data?.items ?? [])
    .filter((item) => item.is_active)
    .map(({ code, label }) => ({ value: code, label }));
}

function materialFields(types: readonly Option[], item?: ManagedBreakMaterial): HrField[] {
  return [
    { key: 'title', label: 'Título', value: item?.title ?? '' },
    { key: 'type', label: 'Tipo de pausa', options: types, value: item?.type ?? '' },
    {
      key: 'minutes',
      label: 'Duración en minutos',
      type: 'number',
      value: String(item?.minutes ?? 5),
    },
    {
      key: 'posture',
      label: 'Cómo se hace',
      options: optionsOf(BREAK_POSTURES),
      value: item?.posture ?? 'sitting',
    },
    {
      key: 'with_music',
      label: 'Música',
      type: 'checkboxes',
      options: [{ value: 'yes', label: 'Tiene música' }],
      value: item?.with_music === true ? 'yes' : '',
    },
    { key: 'source', label: 'Fuente o autor', value: item?.source ?? '' },
    {
      key: 'video_url',
      label: 'Enlace de video (opcional)',
      value: item?.video_url ?? '',
      hint: 'Empieza por https:// y se abre en otra pestaña.',
    },
  ];
}

function materialBody(values: Record<string, string>, steps: readonly BreakStep[]): unknown {
  const { minutes, with_music: music, video_url: video, ...rest } = values;
  return {
    ...rest,
    minutes: Number(minutes),
    with_music: music === 'yes',
    video_url: orNull(video),
    steps,
  };
}

interface MaterialFormProps {
  readonly item?: ManagedBreakMaterial;
  readonly types: readonly Option[];
  readonly onDone: () => void;
}

/** Crea o corrige; sin archivo nuevo se conserva el que ya tenía, salvo que se quite. */
function useSaveMaterial(item: ManagedBreakMaterial | undefined, dropFile: boolean) {
  const api = useApiClient();
  const kept = dropFile ? null : (item?.file_id ?? null);
  return (input: SaveBreakMaterial, csrfToken: string, idempotencyKey: string) => {
    const body = { ...input, file_id: input.file_id ?? kept };
    return item === undefined
      ? api.post(MATERIALS, { body, csrfToken, idempotencyKey })
      : api.patch(`${MATERIALS}/${item.id}`, { body, csrfToken, version: item.version });
  };
}

function MaterialForm({ item, types, onDone }: MaterialFormProps): JSX.Element {
  const [steps, setSteps] = useState<readonly BreakStep[]>(item?.steps ?? []);
  const [dropFile, setDropFile] = useState(false);
  const save = useSaveMaterial(item, dropFile);
  const hasFile = item?.has_file === true;
  return (
    <HrForm
      fields={materialFields(types, item)}
      attachment={{
        key: 'file_id',
        label: hasFile ? 'Cambiar archivo (opcional)' : 'Archivo (opcional)',
      }}
      schema={saveBreakMaterialSchema}
      prepare={(values) => materialBody(values, steps)}
      run={save}
      label="Guardar"
      onDone={onDone}
    >
      {hasFile ? (
        <CheckboxField
          id="quitar-archivo"
          label="Quitar el archivo actual"
          hint="Si adjunta otro, reemplaza al actual."
          checked={dropFile}
          onChange={setDropFile}
        />
      ) : null}
      <StepsEditor steps={steps} onChange={setSteps} />
    </HrForm>
  );
}

function StatusActions({ item }: { readonly item: ManagedBreakMaterial }): JSX.Element {
  const api = useApiClient();
  const move = (action: 'publish' | 'retire') => (csrfToken: string) =>
    api.post(`${MATERIALS}/${item.id}/actions/${action}`, {
      body: {},
      csrfToken,
      version: item.version,
    });
  if (item.status === 'published') {
    return (
      <HrActionButton
        key="retire"
        label="Retirar"
        pendingLabel="Retirando…"
        ariaLabel={`Retirar ${item.title}`}
        run={move('retire')}
        confirm={{
          title: `Retirar ${item.title}`,
          description:
            'Los colaboradores dejan de verla. Lo que ya quedó registrado no cambia y puede publicarla de nuevo.',
          confirmLabel: 'Sí, retirar',
        }}
      />
    );
  }
  return (
    <HrActionButton
      key="publish"
      variant="primary"
      label="Publicar"
      pendingLabel="Publicando…"
      ariaLabel={`Publicar ${item.title}`}
      run={move('publish')}
    />
  );
}

const STATUS_TONES = { draft: 'warning', published: 'success', retired: 'neutral' } as const;

function materialRow(item: ManagedBreakMaterial, types: readonly Option[]): HrRow {
  return {
    title: item.title,
    detail: `${item.type_label}, ${materialSummary(item)}`,
    status: <Badge tone={STATUS_TONES[item.status]}>{BREAK_MATERIAL_STATUS[item.status]}</Badge>,
    mark: String(item.version),
    content: (
      <div className="flex flex-col gap-4">
        <MaterialBody material={item} />
        <MaterialLinks material={item} base={MATERIALS} />
        <RowActions>
          <StatusActions item={item} />
          <NewRecord
            allowed={item.status !== 'retired'}
            variant="outline"
            label="Editar"
            ariaLabel={`Editar ${item.title}`}
            title={`Editar ${item.title}`}
            description="El cambio se ve de una vez si ya está publicada."
          >
            {(close) => <MaterialForm item={item} types={types} onDone={close} />}
          </NewRecord>
        </RowActions>
      </div>
    ),
  };
}

export function BreaksMaterial(): JSX.Element {
  const types = useBreakTypes();
  const query = useSstQuery(MATERIALS, managedBreakMaterialListResponseSchema);
  return (
    <HrBlock
      id="material-pausas"
      title="Material"
      action={
        <NewRecord
          allowed
          label="Crear material"
          title="Crear material"
          description="Queda en borrador hasta que lo publique."
        >
          {(close) => <MaterialForm types={types} onDone={close} />}
        </NewRecord>
      }
    >
      <HrNote>
        Use solo material propio, oficial o con licencia, e indique siempre la fuente o el autor.
      </HrNote>
      <QueryState query={query} loadingLabel="Cargando el material">
        {({ data }) => (
          <HrRows
            label="Material de pausas"
            items={data}
            empty="Aún no hay material. Cree la primera rutina."
            keyOf={(item) => item.id}
            rowOf={(item) => materialRow(item, types)}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
