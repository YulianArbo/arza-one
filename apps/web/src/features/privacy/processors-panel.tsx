'use client';

import type { Processor } from '@arza/contracts';
import { Badge, EmptyState, FactList } from '@arza/ui';
import type { JSX } from 'react';

import { RecordTable } from '../../components/record-table';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { ActiveBadge, RecordDialog } from '../organization/record-dialog';
import { SupportButton } from '../files/support-button';
import { ProcessorForm } from './processor-form';
import { useProcessors } from './queries';

// Privacidad › Encargados (B17; Ley 1581, arts. 17, 18 y 26): proveedores con acceso a datos
// personales, el país donde los tratan y su contrato de transmisión. Sin contrato, la alerta.

const nameOf = (processor: Processor): string => processor.party.name ?? 'Tercero retirado';

function ContractBadge({ processor }: { readonly processor: Processor }): JSX.Element {
  return processor.has_contract ? (
    <Badge tone="success">Con contrato</Badge>
  ) : (
    <Badge tone="destructive">Falta contrato de transmisión</Badge>
  );
}

function ProcessorActions({ processor }: { readonly processor: Processor }): JSX.Element {
  const name = nameOf(processor);
  return (
    <RowActions>
      {processor.contract_file_id === null ? null : (
        <SupportButton
          path={`/v1/processors/${processor.id}/contract`}
          label="Abrir contrato"
          context={name}
        />
      )}
      <RecordDialog
        triggerLabel="Editar"
        triggerAriaLabel={`Editar el encargado ${name}`}
        variant="outline"
        title={`Editar ${name}`}
        description="Los cambios quedan en la auditoría."
      >
        {(close) => <ProcessorForm processor={processor} onDone={close} />}
      </RecordDialog>
    </RowActions>
  );
}

function processorRow(processor: Processor): HrRow {
  return {
    title: nameOf(processor),
    detail: processor.service,
    status: (
      <span className="flex flex-wrap gap-1">
        <ContractBadge processor={processor} />
        <ActiveBadge active={processor.status === 'active'} />
      </span>
    ),
    mark: String(processor.version),
    content: (
      <>
        <FactList
          facts={[
            { label: 'País', value: processor.country },
            { label: 'Revisión', value: formatDate(processor.review_on) },
          ]}
        />
        <ProcessorActions processor={processor} />
      </>
    ),
  };
}

function ProcessorsTable({ items }: { readonly items: readonly Processor[] }): JSX.Element {
  return (
    <RecordTable
      label="Encargados del tratamiento"
      headers={['Organización', 'Servicio', 'País', 'Contrato', 'Revisión', 'Estado', '']}
      items={items}
      keyOf={(processor) => processor.id}
      cellsOf={(processor) => [
        <span key="name" className="font-medium">
          {nameOf(processor)}
        </span>,
        processor.service,
        processor.country,
        <ContractBadge key="contract" processor={processor} />,
        formatDate(processor.review_on),
        <ActiveBadge key="status" active={processor.status === 'active'} />,
        <ProcessorActions key="actions" processor={processor} />,
      ]}
      rowOf={processorRow}
    />
  );
}

export function ProcessorsPanel(): JSX.Element {
  const processors = useProcessors();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <RecordDialog
          triggerLabel="Registrar encargado"
          title="Registrar un encargado"
          description="Un proveedor que trata datos personales por cuenta de la empresa."
        >
          {(close) => <ProcessorForm processor={null} onDone={close} />}
        </RecordDialog>
      </div>
      <QueryState query={processors} loadingLabel="Cargando los encargados">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              title="Todavía no hay encargados"
              description="Registre a los proveedores que tratan datos personales, como la nube o el correo."
            />
          ) : (
            <ProcessorsTable items={data.data} />
          )
        }
      </QueryState>
    </div>
  );
}
