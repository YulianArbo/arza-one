'use client';

import {
  CONTRACT_AMENDMENT_KINDS,
  companySignerListResponseSchema,
  contractAmendmentCreatedSchema,
  hrPositionListResponseSchema,
  type CompanySignerOption,
  type ContractAmendmentKind,
  type EmployeeDetail,
  type HrRef,
} from '@arza/contracts';
import { useMemo, useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { NewRecord } from '../finance/ledger-ui';
import { useCatalog } from '../organization/queries';
import { amendmentFields, amendmentFormSchema } from './amendment-fields';
import { HrForm } from './hr-form';
import { useHrQuery } from './hr-queries';

// Preparar una prórroga u otrosí (B51, E4.2): Talento Humano elige el tipo, escribe el cambio,
// genera el formato oficial o adjunta el PDF y elige quién firma por la empresa. Sale a firma del colaborador y luego de la
// Dirección; firmada, la plataforma aplica el cambio en su fecha (decisión 28).

const SALARY_BANDS = 'hr_salary_bands';
const PDF = { key: 'file_id', label: 'Modificación en PDF', accept: 'application/pdf' } as const;
const OPTIONAL_PDF = { ...PDF, label: 'Otrosí en PDF (si no usa el formato oficial)' } as const;

interface AmendmentData {
  readonly record: EmployeeDetail;
  readonly signers: readonly CompanySignerOption[];
  readonly positions: readonly HrRef[];
  readonly bands: readonly { readonly value: string; readonly label: string }[];
}

const LABEL = {
  extension: 'Enviar a firma',
  position_salary: 'Preparar otrosí',
  work_mode: 'Preparar otrosí',
} as const satisfies Record<ContractAmendmentKind, string>;

function AmendmentBodyForm(props: {
  readonly kind: ContractAmendmentKind;
  readonly data: AmendmentData;
  readonly onDone: () => void;
}): JSX.Element {
  const api = useApiClient();
  const [key] = useState(() => crypto.randomUUID());
  const { kind, data } = props;
  const schema = useMemo(() => amendmentFormSchema(kind), [kind]);
  const ready = data.signers.filter((signer) => signer.ready);
  const named = ({ id, name }: HrRef) => ({ value: id, label: name });
  return (
    <HrForm
      fields={amendmentFields(kind, {
        workMode: data.record.employee.work_mode,
        positions: data.positions.map(named),
        bands: data.bands,
        signers: ready.map(named),
      })}
      attachment={kind === 'extension' ? PDF : OPTIONAL_PDF}
      schema={schema}
      run={(body, csrfToken) =>
        api.post(`/v1/hr/employees/${data.record.employee.id}/contract/amendments`, {
          body,
          csrfToken,
          schema: contractAmendmentCreatedSchema,
          idempotencyKey: key,
        })
      }
      label={LABEL[kind]}
      onDone={props.onDone}
    />
  );
}

function AmendmentForm(props: {
  readonly kind: ContractAmendmentKind;
  readonly record: EmployeeDetail;
  readonly onDone: () => void;
}): JSX.Element {
  const signers = useHrQuery('/v1/hr/employees/company-signers', companySignerListResponseSchema);
  const positions = useHrQuery('/v1/hr/vacancies/positions', hrPositionListResponseSchema);
  const bands = (useCatalog(SALARY_BANDS).data?.items ?? [])
    .filter(({ is_active }) => is_active)
    .map(({ code, label }) => ({ value: code, label }));
  return (
    <QueryState query={signers} loadingLabel="Cargando firmantes">
      {({ data: availableSigners }) => (
        <QueryState query={positions} loadingLabel="Cargando cargos">
          {({ data: availablePositions }) => (
            <AmendmentBodyForm
              kind={props.kind}
              data={{
                record: props.record,
                signers: availableSigners,
                positions: availablePositions,
                bands,
              }}
              onDone={props.onDone}
            />
          )}
        </QueryState>
      )}
    </QueryState>
  );
}

const DESCRIPTIONS: Record<ContractAmendmentKind, string> = {
  extension: 'La nueva terminación rige cuando todos firman.',
  position_salary: 'El cargo y el salario cambian desde la fecha indicada, una vez firmado.',
  work_mode: 'La modalidad cambia desde la fecha indicada, una vez firmado.',
};

/** Un botón por tipo de modificación; la prórroga solo para contratos a término fijo. */
export function PrepareAmendment(props: {
  readonly record: EmployeeDetail;
  readonly kinds: readonly ContractAmendmentKind[];
}): JSX.Element {
  return (
    <div className="flex flex-wrap gap-3">
      {props.kinds.map((kind) => (
        <NewRecord
          key={kind}
          allowed
          variant="outline"
          label={`Preparar ${CONTRACT_AMENDMENT_KINDS[kind].toLowerCase()}`}
          title={`Preparar ${CONTRACT_AMENDMENT_KINDS[kind].toLowerCase()}`}
          description={DESCRIPTIONS[kind]}
        >
          {(close) => <AmendmentForm kind={kind} record={props.record} onDone={close} />}
        </NewRecord>
      ))}
    </div>
  );
}
