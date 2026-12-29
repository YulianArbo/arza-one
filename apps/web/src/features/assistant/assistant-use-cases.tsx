'use client';

import { aiUseCaseListResponseSchema, type AiUseCaseSetting } from '@arza/contracts';
import { Badge, Button, FactList, FormField, PageHeader } from '@arza/ui';
import { useState, type JSX, type ReactNode, type SubmitEvent } from 'react';

import { RecordTable } from '../../components/record-table';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import type { HrRow } from '../hr/hr-block';
import { useAssistantAction, useAssistantQuery } from './assistant-queries';
import { USE_CASE_LABELS } from './labels';
import { shownDate } from '../direction/direction-queries';

// Usos activos del asistente (B47, decisión 7): el Oficial de datos activa cada uso después de
// aprobar su evaluación de impacto y la registra aquí. Apagar un uso no pide nada más.

interface Change {
  readonly setting: AiUseCaseSetting;
  readonly enabled: boolean;
  readonly reference: string | null;
  readonly approvedOn: string | null;
}

function useSaveUseCase() {
  const api = useApiClient();
  return useAssistantAction(async (change: Change, csrfToken) => {
    await api.put(`/v1/ai/use-cases/${change.setting.use_case}`, {
      body: {
        enabled: change.enabled,
        assessment_reference: change.reference,
        assessment_approved_on: change.approvedOn,
        version: change.setting.version,
      },
      csrfToken,
    });
  }, 'Los cambios quedaron guardados.');
}

interface EnableProps {
  readonly setting: AiUseCaseSetting;
  readonly onSave: (change: Change) => void;
}

/** Activar pide la evaluación de impacto aprobada y su fecha (decisión 7). */
function useEnableForm(props: EnableProps) {
  const [reference, setReference] = useState(props.setting.assessment_reference ?? '');
  const [approvedOn, setApprovedOn] = useState(props.setting.assessment_approved_on ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (reference.trim().length < 3 || approvedOn === '') {
      setProblem('Escriba la evaluación de impacto aprobada y su fecha.');
      return;
    }
    props.onSave({
      setting: props.setting,
      enabled: true,
      reference: reference.trim(),
      approvedOn,
    });
  };
  return { reference, setReference, approvedOn, setApprovedOn, problem, submit };
}

function EnableForm(props: EnableProps): JSX.Element {
  const form = useEnableForm(props);
  const id = `uso-${props.setting.use_case}`;
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={form.submit} noValidate>
      <FormField
        id={`${id}-evaluacion`}
        label="Evaluación de impacto"
        value={form.reference}
        error={form.problem}
        onChange={(event) => {
          form.setReference(event.target.value);
        }}
      />
      <FormField
        id={`${id}-fecha`}
        label="Aprobada el"
        type="date"
        value={form.approvedOn}
        onChange={(event) => {
          form.setApprovedOn(event.target.value);
        }}
      />
      <Button type="submit" variant="outline">
        Activar
      </Button>
    </form>
  );
}

type OnSave = (change: Change) => void;

function StatusBadge({ setting }: { readonly setting: AiUseCaseSetting }): JSX.Element {
  return (
    <Badge tone={setting.enabled ? 'success' : 'neutral'}>
      {setting.enabled ? 'Activo' : 'Apagado'}
    </Badge>
  );
}

function assessmentOf(setting: AiUseCaseSetting): string {
  if (setting.assessment_reference === null) return '—';
  return `${setting.assessment_reference} (${shownDate(setting.assessment_approved_on)})`;
}

/** Apagar el uso o, si está apagado, activarlo con su evaluación. */
function UseCaseAction(props: EnableProps): JSX.Element {
  const { setting, onSave } = props;
  if (!setting.enabled) return <EnableForm setting={setting} onSave={onSave} />;
  return (
    <Button
      variant="outline"
      onClick={() => {
        onSave({ setting, enabled: false, reference: null, approvedOn: null });
      }}
    >
      Apagar
    </Button>
  );
}

function settingCells(setting: AiUseCaseSetting, onSave: OnSave): readonly ReactNode[] {
  return [
    USE_CASE_LABELS[setting.use_case],
    <StatusBadge key="estado" setting={setting} />,
    assessmentOf(setting),
    <UseCaseAction key="accion" setting={setting} onSave={onSave} />,
  ];
}

/** El mismo uso en el celular. */
function settingRow(setting: AiUseCaseSetting, onSave: OnSave): HrRow {
  return {
    title: USE_CASE_LABELS[setting.use_case],
    status: <StatusBadge setting={setting} />,
    mark: String(setting.version),
    content: (
      <>
        <FactList facts={[{ label: 'Evaluación de impacto', value: assessmentOf(setting) }]} />
        <UseCaseAction setting={setting} onSave={onSave} />
      </>
    ),
  };
}

export function UseCasesPage(): JSX.Element {
  const list = useAssistantQuery('/v1/ai/use-cases', aiUseCaseListResponseSchema);
  const save = useSaveUseCase();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Usos activos del asistente"
        description="Active cada uso solo después de aprobar su evaluación de impacto (Circular Externa 002 de 2024 de la SIC)."
      />
      {save.error === null ? null : <FormError error={save.error} />}
      <QueryState query={list} loadingLabel="Cargando los usos">
        {(data) => (
          <RecordTable
            label="Usos del asistente"
            headers={['Uso', 'Estado', 'Evaluación de impacto', '']}
            items={data.data}
            keyOf={(setting) => setting.use_case}
            cellsOf={(setting) => settingCells(setting, save.execute)}
            rowOf={(setting) => settingRow(setting, save.execute)}
          />
        )}
      </QueryState>
      {save.dialog}
    </div>
  );
}
