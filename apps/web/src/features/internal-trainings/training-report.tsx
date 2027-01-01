'use client';

import {
  internalTrainingDetailSchema,
  saveTrainingObservationsSchema,
  trainingReportResponseSchema,
  type InternalTrainingDetail,
  type TrainingReportResponse,
} from '@arza/contracts';
import { Button, PageHeader } from '@arza/ui';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { JSX } from 'react';

import type { DownloadedFile } from '../../lib/api/api-client';
import { useApiClient } from '../../lib/api/api-provider';
import { ActionIcon } from '../../lib/ui/action-icon';
import { FormError } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { HrBlock, HrNote, RowActions } from '../hr/hr-block';
import { HrDialogForm, orNull } from '../hr/hr-dialog';
import { HR_QUERY_ROOT, useHrQuery } from '../hr/hr-queries';
import { ReportHistory, reportHistoryKey } from '../reports/report-history';
import { save } from '../reports/save-file';
import { LOAD_PATH, TRAININGS } from './training-access';
import {
  ReportData,
  ReportIdentity,
  ReportPeople,
  ReportQuestions,
  ReportResults,
  ReportSupports,
} from './training-report-parts';

// Informe de una capacitación interna (B53): provisional mientras está abierta y definitivo al
// cerrarla. Se descarga en Excel y, cerrado, en PDF.

const POLL_MS = 5000;

interface ReportProps {
  readonly id: string;
  readonly report: TrainingReportResponse;
}

/** El informe; cerrado, se revisa solo hasta que su PDF esté listo. */
function useReport(id: string) {
  const api = useApiClient();
  const path = `${TRAININGS}/${id}/report`;
  return useQuery({
    queryKey: [...HR_QUERY_ROOT, path],
    queryFn: ({ signal }) => api.get(path, { schema: trainingReportResponseSchema, signal }),
    refetchInterval: (query) => (query.state.data?.pdf === 'pending' ? POLL_MS : false),
  });
}

function ExcelButton({ id }: { readonly id: string }): JSX.Element {
  const api = useApiClient();
  const download = useAdminAction<undefined, DownloadedFile>({
    run: (_args, csrfToken) =>
      api.download(`${TRAININGS}/${id}/report/export`, { body: {}, csrfToken }),
    invalidate: [reportHistoryKey('internal_training')],
    reason: 'Este informe lleva datos de las personas y su descarga queda registrada.',
    successMessage: 'Descargamos el informe en Excel.',
    onSuccess: save,
  });
  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        pending={download.pending}
        disabled={download.pending}
        onClick={() => {
          download.execute(undefined);
        }}
      >
        {download.pending ? 'Preparando el archivo…' : 'Descargar Excel'}
      </Button>
      {download.error === null ? null : <FormError error={download.error} />}
      {download.dialog}
    </div>
  );
}

const PDF_NOTE: Readonly<Record<TrainingReportResponse['pdf'], string | null>> = {
  none: 'El PDF se genera al cerrar la capacitación.',
  pending: 'El PDF se está generando. Aparece aquí en un momento.',
  ready: null,
};

function Downloads({ id, report }: ReportProps): JSX.Element {
  const note = PDF_NOTE[report.pdf];
  return (
    <div className="flex flex-col gap-3">
      <RowActions>
        <ExcelButton id={id} />
        {report.pdf === 'ready' ? (
          <SupportButton
            path={`${TRAININGS}/${id}/report`}
            label="Descargar PDF"
            context="informe de la capacitación"
          />
        ) : null}
      </RowActions>
      <p role="status" className="text-[0.8125rem] text-muted-foreground empty:hidden">
        {note}
      </p>
    </div>
  );
}

function WriteObservations(props: {
  readonly observations: string | null;
  readonly training: InternalTrainingDetail;
}): JSX.Element {
  const api = useApiClient();
  const { observations, training } = props;
  const { id, version, is_owner: isOwner, stage } = training;
  return (
    <HrDialogForm
      allowed={isOwner && stage === 'published'}
      variant="outline"
      label={observations === null ? 'Escribir observaciones' : 'Editar observaciones'}
      title="Observaciones del informe"
      description="No escriba datos de salud ni de clientes."
      fields={[
        {
          key: 'observations',
          label: 'Observaciones (opcional)',
          type: 'textarea',
          value: observations ?? '',
        },
      ]}
      schema={saveTrainingObservationsSchema}
      prepare={(values) => ({ observations: orNull(values['observations']) })}
      run={(body, csrfToken) =>
        api.patch(`${TRAININGS}/${id}/observations`, { body, csrfToken, version })
      }
      submitLabel="Guardar observaciones"
    />
  );
}

function Observations(props: {
  readonly report: TrainingReportResponse;
  readonly training: InternalTrainingDetail | undefined;
}): JSX.Element {
  const { training } = props;
  const { observations } = props.report;
  return (
    <HrBlock
      id="observaciones"
      title="Observaciones"
      card
      action={
        training === undefined ? null : (
          <WriteObservations observations={observations} training={training} />
        )
      }
    >
      <p className="max-w-[90ch] wrap-anywhere whitespace-pre-line">
        {observations ?? 'Sin observaciones.'}
      </p>
    </HrBlock>
  );
}

function Report({ id, report }: ReportProps): JSX.Element {
  const training = useHrQuery(`${TRAININGS}/${id}`, internalTrainingDetailSchema);
  return (
    <>
      <PageHeader title={`Informe: ${report.training.title}`} />
      <Downloads id={id} report={report} />
      <ReportIdentity report={report} />
      <ReportData report={report} />
      <ReportResults report={report} />
      <ReportPeople report={report} />
      <ReportQuestions report={report} />
      <ReportSupports report={report} />
      <Observations report={report} training={training.data} />
      <HrBlock id="descargas" title="Descargas">
        <HrNote>Cada descarga en Excel queda registrada.</HrNote>
        <ReportHistory report="internal_training" />
      </HrBlock>
    </>
  );
}

export function TrainingReport({ id }: { readonly id: string }): JSX.Element {
  const query = useReport(id);
  return (
    <div className="flex flex-col gap-8">
      <QueryState query={query} loadingLabel="Cargando el informe">
        {(report) => <Report id={id} report={report} />}
      </QueryState>
      <Button asChild variant="outline" className="self-start">
        <Link href={`${LOAD_PATH}/${id}`}>
          <ActionIcon label="Volver" />
          Volver a la capacitación
        </Link>
      </Button>
    </div>
  );
}
