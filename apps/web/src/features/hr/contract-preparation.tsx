'use client';

import {
  contractTermsSchema,
  sendContractSchema,
  termsProblem,
  type ContractPreparation as Preparation,
  type ContractTerms,
  type EmployeeDetail,
} from '@arza/contracts';
import { Button } from '@arza/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, type JSX } from 'react';
import { z } from 'zod';

import { useApiClient } from '../../lib/api/api-provider';
import { FormError } from '../access/form-alert';
import { NewRecord } from '../finance/ledger-ui';
import { contractTermsBody, contractTermsFields } from './contract-terms-fields';
import type { HrAttachment } from './hr-attachment';
import { RowActions } from './hr-block';
import { HrForm } from './hr-form';
import { HR_QUERY_ROOT, useHrAction } from './hr-queries';

// Contrato laboral con el formato oficial (B52, etapa 4): escribir las condiciones, generar el PDF,
// revisarlo y enviarlo a firma. Nada sale a firma sin que Talento Humano lo haya visto.

type ContractView = NonNullable<EmployeeDetail['contract']>;

interface PreparationProps {
  readonly path: string;
  readonly contract: ContractView;
  readonly preparation: Preparation;
}

const AUTHORIZATION: HrAttachment = {
  key: 'authorization_file',
  label: 'Autorización del Inspector de Trabajo en PDF (si el aprendiz es menor de edad)',
  accept: 'application/pdf',
};

/** El campo de la pantalla donde se corrige cada dato del menor de edad. */
const MINOR_FIELDS: Readonly<Record<string, string>> = {
  number: 'authorization_number',
  issued_on: 'authorization_date',
  file_id: AUTHORIZATION.key,
};

function fieldOf(path: readonly PropertyKey[]): string {
  const [first, second] = path.map(String);
  if (first !== 'minor') return first ?? 'form';
  return MINOR_FIELDS[second ?? ''] ?? second ?? 'is_minor';
}

function savedAuthorization(terms: ContractTerms | null): string | null {
  return terms?.type === 'apprenticeship' ? (terms.minor?.file_id ?? null) : null;
}

/** Valida el formulario plano y entrega las condiciones como las espera la API. */
function termsFormSchema(contract: ContractView, saved: ContractTerms | null) {
  return z.record(z.string(), z.string().nullable()).transform((flat, context) => {
    const { [AUTHORIZATION.key]: uploaded = null, ...fields } = flat;
    const values = Object.fromEntries(
      Object.entries(fields).map(([key, value]) => [key, value ?? '']),
    );
    const authorization = uploaded ?? savedAuthorization(saved);
    const parsed = contractTermsSchema.safeParse(
      contractTermsBody(contract.type, values, authorization),
    );
    if (!parsed.success) {
      for (const { path, message } of parsed.error.issues) {
        context.addIssue({ code: 'custom', path: [fieldOf(path)], message });
      }
      return z.NEVER;
    }
    const dates = { startsOn: contract.starts_on, endsOn: contract.ends_on };
    const problem = termsProblem(parsed.data, dates);
    if (problem === null) return { terms: parsed.data };
    context.addIssue({ code: 'custom', path: [problem.field], message: problem.message });
    return z.NEVER;
  });
}

function TermsForm(props: PreparationProps & { readonly onDone: () => void }): JSX.Element {
  const api = useApiClient();
  const { contract } = props;
  const { terms } = props.preparation;
  const schema = useMemo(() => termsFormSchema(contract, terms), [contract, terms]);
  return (
    <HrForm
      fields={contractTermsFields(contract.type, terms)}
      attachment={contract.type === 'apprenticeship' ? AUTHORIZATION : undefined}
      schema={schema}
      run={(body, csrfToken) =>
        api.put(`${props.path}/contract/terms`, { body, csrfToken, version: contract.version })
      }
      label="Guardar condiciones"
      onDone={props.onDone}
    />
  );
}

/** Lo que impide generar el documento, con lo que se debe hacer. */
function Pending({ preparation }: { readonly preparation: Preparation }): JSX.Element | null {
  const { missing, format_ready: ready, format_code: code } = preparation;
  if (missing.length === 0 && ready) return null;
  return (
    <div role="status" className="space-y-2 rounded-lg border p-3">
      {ready ? null : (
        <p>Calidad debe publicar el formato {code} con su Word oficial antes de generarlo.</p>
      )}
      {missing.length === 0 ? null : (
        <>
          <p className="font-medium">Complete en la ficha del colaborador:</p>
          <ul className="list-disc pl-5">
            {missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function GenerateButton(props: PreparationProps): JSX.Element {
  const api = useApiClient();
  const { terms, missing, format_ready: ready, document } = props.preparation;
  const action = useHrAction<undefined>((_, csrfToken) =>
    api.post(`${props.path}/contract/actions/generate`, {
      body: {},
      csrfToken,
      version: props.contract.version,
    }),
  );
  const blocked = terms === null || missing.length > 0 || !ready;
  return (
    <>
      <Button
        type="button"
        // Es la acción que sigue solo cuando ya se puede y todavía no hay PDF.
        variant={document === 'ready' || blocked ? 'outline' : 'primary'}
        pending={action.pending}
        failed={action.error !== null}
        disabled={blocked || action.pending}
        onClick={() => {
          action.execute(undefined);
        }}
      >
        {document === 'none' ? 'Generar contrato' : 'Volver a generar'}
      </Button>
      {action.error === null ? null : <FormError error={action.error} />}
      {action.dialog}
    </>
  );
}

export function RefreshButton(): JSX.Element {
  const client = useQueryClient();
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        void client.invalidateQueries({ queryKey: HR_QUERY_ROOT });
      }}
    >
      Ver si ya está listo
    </Button>
  );
}

const REVIEWED = [
  {
    key: 'reviewed',
    label: '¿Abrió el PDF y revisó sus datos?',
    options: [{ value: 'yes', label: 'Sí, lo revisé y está correcto' }],
  },
] as const;

/** Confirmación de quien revisó el PDF; sirve para el contrato y para sus otrosíes. */
export function SendReviewed(props: {
  readonly path: string;
  readonly version: number;
  readonly title: string;
  readonly ariaLabel?: string;
  readonly allowed: boolean;
}): JSX.Element {
  const api = useApiClient();
  return (
    <NewRecord
      allowed={props.allowed}
      label="Revisar y enviar a firma"
      {...(props.ariaLabel !== undefined && { ariaLabel: props.ariaLabel })}
      title={props.title}
      description="Primero firma la persona y después la empresa. Un documento en firma ya no se edita."
    >
      {(close) => (
        <HrForm
          fields={REVIEWED}
          schema={sendContractSchema}
          prepare={(values) => ({ reviewed: values['reviewed'] === 'yes' })}
          run={(body, csrfToken) =>
            api.post(`${props.path}/actions/send`, { body, csrfToken, version: props.version })
          }
          label="Enviar a firma"
          onDone={close}
        />
      )}
    </NewRecord>
  );
}

export const DOCUMENT_TEXT: Readonly<Record<Preparation['document'], string>> = {
  none: 'El documento todavía no se ha generado.',
  pending: 'La plataforma está generando el PDF. Tarda unos segundos.',
  ready: 'El PDF está listo. Ábralo, revíselo y envíelo a firma.',
  failed: 'No se pudo generar el PDF. Vuelva a intentarlo o avise a Calidad.',
};

export function ContractPreparation(props: PreparationProps): JSX.Element {
  const { preparation, contract, path } = props;
  const written = preparation.terms !== null;
  return (
    <div className="flex flex-col gap-4">
      <p>
        Formato oficial {preparation.format_code}. {DOCUMENT_TEXT[preparation.document]}
      </p>
      <Pending preparation={preparation} />
      <RowActions>
        <NewRecord
          allowed
          variant={written ? 'outline' : 'primary'}
          label={written ? 'Editar condiciones' : 'Escribir condiciones'}
          title="Condiciones del contrato"
          description="Los datos de la persona, el cargo, las fechas y el salario ya están en la plataforma."
        >
          {(close) => <TermsForm {...props} onDone={close} />}
        </NewRecord>
        <GenerateButton {...props} />
        {preparation.document === 'pending' ? <RefreshButton /> : null}
        <SendReviewed
          path={`${path}/contract`}
          version={contract.version}
          title="Enviar el contrato a firma"
          allowed={preparation.document === 'ready'}
        />
      </RowActions>
    </div>
  );
}
