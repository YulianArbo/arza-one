'use client';

import { REPORTS, type ReportKey } from '@arza/contracts';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@arza/ui';
import type { QueryKey } from '@tanstack/react-query';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useState, type JSX, type SubmitEvent } from 'react';

import type { DownloadedFile } from '../../lib/api/api-client';
import { useApiClient } from '../../lib/api/api-provider';
import { FormError, FormSuccess } from '../access/form-alert';
import { useAdminAction } from '../administration/admin-action';
import { usePermissions } from '../session/permissions';
import {
  filterBody,
  initialFilters,
  ReportFilterFields,
  type FilterValues,
} from './report-filters';
import { ReportHistory, reportHistoryKey } from './report-history';
import { save } from './save-file';

// Ventana única para exportar un reporte en Excel (B52, etapa 6): filtros, descarga e historial. Los
// archivos para el software de nómina y el contable conservan además su CSV.

interface ReportExportProps {
  readonly report: ReportKey;
  /** Filtros de la pantalla, para los reportes que los usan. */
  readonly screenFilters?: Readonly<Record<string, unknown>>;
  /** Mes o rango con que se abre la ventana. */
  readonly start?: Partial<FilterValues>;
  /** Segundo formato: la ruta que entrega el CSV de ese mes. */
  readonly csv?: (period: string) => DownloadRequest;
  /** Otras consultas que cambian al exportar. */
  readonly invalidate?: readonly QueryKey[];
  readonly label?: string;
  /** Nombre completo del botón cuando hay varios en la pantalla. */
  readonly ariaLabel?: string;
  readonly size?: 'sm' | 'md';
}

interface DownloadRequest {
  readonly path: string;
  readonly body: Readonly<Record<string, unknown>>;
}

/** Botón «Exportar a Excel» con su ventana; no aparece sin el permiso del reporte. */
export function ReportExport(props: ReportExportProps): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const { title, code, permission } = REPORTS[props.report];
  if (!usePermissions().can(permission)) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={props.size ?? 'md'}
          aria-label={props.ariaLabel}
        >
          <FileSpreadsheet aria-hidden="true" />
          {props.label ?? 'Exportar a Excel'}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {code === null ? 'Código por asignar' : `Formato ${code}`}. El archivo lleva el logo y
            el encabezado de la empresa. Cada descarga queda registrada.
          </DialogDescription>
        </DialogHeader>
        {open ? <ExportForm {...props} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function useDownload(report: ReportKey, others: readonly QueryKey[]) {
  const api = useApiClient();
  return useAdminAction<DownloadRequest, DownloadedFile>({
    run: ({ path, body }, csrfToken) => api.download(path, { body, csrfToken }),
    invalidate: [reportHistoryKey(report), ...others],
    reason: 'Este reporte lleva información de la empresa y su descarga queda registrada.',
    successMessage: null,
    onSuccess: save,
  });
}

function DownloadButtons(props: {
  readonly pending: boolean;
  readonly onCsv: (() => void) | undefined;
}): JSX.Element {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={props.pending}>
        <Download aria-hidden="true" />
        {props.pending ? 'Preparando el archivo…' : 'Descargar Excel'}
      </Button>
      {props.onCsv === undefined ? null : (
        <Button type="button" variant="outline" disabled={props.pending} onClick={props.onCsv}>
          Descargar CSV para el software
        </Button>
      )}
    </div>
  );
}

function Outcome(props: {
  readonly fileName: string | undefined;
  readonly error: unknown;
}): JSX.Element {
  return (
    <>
      <div aria-live="polite">
        {props.fileName === undefined ? null : (
          <FormSuccess message={`Descargamos el archivo ${props.fileName}.`} />
        )}
      </div>
      {props.error === null ? null : <FormError error={props.error} />}
    </>
  );
}

function ExportForm(props: ReportExportProps): JSX.Element {
  const { report, screenFilters = {}, csv } = props;
  const { path, filter } = REPORTS[report];
  const [values, setValues] = useState<FilterValues>({ ...initialFilters(), ...props.start });
  const [problems, setProblems] = useState<Readonly<Record<string, string>>>({});
  const action = useDownload(report, props.invalidate ?? []);
  const download = (target: (body: Record<string, unknown>) => DownloadRequest): void => {
    const result = filterBody(filter, values);
    setProblems('problems' in result ? result.problems : {});
    if ('body' in result) action.execute(target(result.body));
  };
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    download((body) => ({ path, body: { ...screenFilters, ...body } }));
  };
  const downloadCsv = (): void => {
    if (csv !== undefined) download(() => csv(values.period));
  };
  return (
    <div className="flex flex-col gap-5">
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <ReportFilterFields
          idPrefix={`reporte-${report}`}
          filter={filter}
          values={values}
          problems={problems}
          onChange={setValues}
        />
        <DownloadButtons
          pending={action.pending}
          onCsv={csv === undefined ? undefined : downloadCsv}
        />
      </form>
      <Outcome fileName={action.result?.fileName} error={action.error} />
      {action.dialog}
      <ReportHistory report={report} />
    </div>
  );
}
