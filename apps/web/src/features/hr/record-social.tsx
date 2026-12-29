'use client';

import {
  AFFILIATION_STATUS,
  healthAffiliationSchema,
  pensionAffiliationSchema,
  plainAffiliationSchema,
  RISK_CLASSES,
  riskAffiliationSchema,
  SOCIAL_SECURITY,
  SOCIAL_SECURITY_KINDS,
  type CatalogItem,
  type RecordSectionResponse,
  type SocialSecurityKind,
  type SocialSecurityRecord,
} from '@arza/contracts';
import { Badge, ChangeMark, cn, FactList, type Fact } from '@arza/ui';
import type { JSX } from 'react';
import type { z } from 'zod';

import { formatDate } from '../../lib/format/date-time';
import { NewRecord } from '../finance/ledger-ui';
import { useCatalog } from '../organization/queries';
import { HrBlock, RowActions } from './hr-block';
import { HrForm } from './hr-form';
import { useAffiliationFields } from './record-social-fields';
import { VoluntaryPlan } from './record-voluntary-plan';
import {
  emptyToNull,
  keepSupport,
  OpenRecordSupport,
  RecordTab,
  SUPPORT_LABEL,
  useSaveSection,
  type SectionContext,
} from './record-section';

// Seguridad social de la ficha (B52), por subsistema. La API calcula la cobertura de la ARL.

type Social = Extract<RecordSectionResponse, { section: 'social_security' }>;

const PENDING = {
  status: 'pending',
  entity: null,
  affiliated_on: null,
  coverage_starts_on: null,
  justification: null,
  support_file_id: null,
} as const;

/** Lo que se guarda cuando se diligencia el primer subsistema: los demás quedan pendientes. */
const EMPTY: SocialSecurityRecord = {
  health: { ...PENDING, special_regime: null },
  pension: { ...PENDING, pensioner: false },
  risk: { ...PENDING, risk_class: null, late_justification: null },
  family: PENDING,
  severance: PENDING,
  voluntary_plan: null,
};

const SCHEMAS = {
  health: healthAffiliationSchema,
  pension: pensionAffiliationSchema,
  risk: riskAffiliationSchema,
  family: plainAffiliationSchema,
  severance: plainAffiliationSchema,
} as const;

const NULLABLE = [
  'entity',
  'affiliated_on',
  'coverage_starts_on',
  'justification',
  'special_regime',
  'risk_class',
  'late_justification',
];

function affiliationBody(values: Record<string, string>) {
  const { pensioner, ...rest } = values;
  const body = emptyToNull(rest, NULLABLE);
  return pensioner === undefined ? body : { ...body, pensioner: pensioner === 'si' };
}

function AffiliationForm(props: {
  readonly kind: SocialSecurityKind;
  readonly record: Social;
  readonly employeeId: string;
  readonly onDone: () => void;
}): JSX.Element {
  const { kind, record } = props;
  const data = record.data ?? EMPTY;
  const save = useSaveSection(props.employeeId);
  const fields = useAffiliationFields(kind, data);
  const schema: z.ZodType<SocialSecurityRecord[SocialSecurityKind]> = SCHEMAS[kind];
  return (
    <HrForm
      key={String(fields.find((field) => field.key === 'entity')?.options?.length)}
      fields={fields}
      schema={keepSupport(schema, data[kind].support_file_id)}
      prepare={affiliationBody}
      attachment={{ key: 'support_file_id', label: SUPPORT_LABEL }}
      run={(input, csrfToken) =>
        save(
          { section: 'social_security', data: { ...data, [kind]: input } },
          record.version,
          csrfToken,
        )
      }
      label="Guardar afiliación"
      onDone={props.onDone}
    />
  );
}

/** Avisos del subsistema: entidad en medida especial o EPS solo del régimen subsidiado. */
function EntityNotice(props: {
  readonly kind: SocialSecurityKind;
  readonly item: CatalogItem | undefined;
}): JSX.Element | null {
  const { kind, item } = props;
  const details = item?.details ?? null;
  return (
    <>
      {kind === 'health' && details?.regime === 'Subsidiado' ? (
        <p role="note" className="text-sm font-medium">
          Un trabajador dependiente cotiza en el régimen contributivo. Confirme si el colaborador
          está en movilidad.
        </p>
      ) : null}
      {details?.note === undefined ? null : (
        <p className="text-sm">Medida de la Superintendencia: {details.note}.</p>
      )}
    </>
  );
}

function entityName(kind: SocialSecurityKind, data: SocialSecurityRecord, item?: CatalogItem) {
  if (kind === 'health' && data.health.special_regime !== null) {
    return `Régimen especial o de excepción: ${data.health.special_regime}`;
  }
  if (kind === 'pension' && data.pension.pensioner) return 'Pensionado: no cotiza a pensión';
  return item?.label ?? data[kind].entity;
}

interface AffiliationProps {
  readonly context: SectionContext;
  readonly kind: SocialSecurityKind;
  readonly record: Social;
  readonly hireDate: string;
}

function AffiliationFacts(props: {
  readonly kind: SocialSecurityKind;
  readonly data: SocialSecurityRecord;
  readonly item: CatalogItem | undefined;
}): JSX.Element {
  const { kind, data, item } = props;
  const { status, affiliated_on: date, coverage_starts_on: coverage, justification } = data[kind];
  const { risk_class: riskClass } = data.risk;
  const dates: readonly Fact[] = [
    {
      label: kind === 'severance' ? 'Elegido el' : 'Afiliado el',
      value: date && formatDate(date),
    },
    { label: 'Cobertura desde', value: coverage && formatDate(coverage) },
  ];
  return (
    <FactList
      marks
      facts={[
        { label: 'Entidad', value: entityName(kind, data, item) },
        // En riesgos laborales las fechas van en sus tres pasos.
        ...(kind === 'risk'
          ? [{ label: 'Clase de riesgo', value: riskClass && RISK_CLASSES[riskClass] }]
          : dates),
        ...(status === 'not_applicable' ? [{ label: 'Justificación', value: justification }] : []),
      ]}
    />
  );
}

/** Afiliación, cobertura y primer día de trabajo: la ARL debe cubrir antes de empezar. */
function RiskSteps(props: {
  readonly risk: SocialSecurityRecord['risk'];
  readonly hireDate: string;
}): JSX.Element {
  const steps = [
    ['Afiliación', props.risk.affiliated_on],
    ['Empieza la cobertura', props.risk.coverage_starts_on],
    ['Primer día de trabajo', props.hireDate],
  ] as const;
  return (
    <ol className="grid gap-4 sm:grid-cols-3">
      {steps.map(([name, date], index) => (
        <li key={name} className="flex flex-col gap-1">
          <span
            aria-hidden="true"
            className={cn(
              'mx-1 mb-1 h-2 -skew-x-13 rounded-[3px]',
              date === null ? 'border bg-muted' : 'bg-(--module)',
            )}
          />
          <span className="text-[0.8125rem] text-muted-foreground">
            {index + 1}. {name}
          </span>
          <ChangeMark value={date} className="self-start font-semibold">
            {date === null ? <span className="text-warning">Sin registrar</span> : formatDate(date)}
          </ChangeMark>
        </li>
      ))}
    </ol>
  );
}

function AffiliationActions({ context, kind, record }: AffiliationProps): JSX.Element {
  const { employeeId, editable } = context;
  const { label } = SOCIAL_SECURITY[kind];
  const support = record.data?.[kind].support_file_id ?? null;
  return (
    <RowActions>
      <NewRecord
        allowed={editable}
        // La ARL que impide vincular es lo que sigue; los demás subsistemas pueden esperar.
        variant={kind === 'risk' && record.risk_problem !== null ? 'primary' : 'outline'}
        label="Editar"
        ariaLabel={`Editar ${label}`}
        title={label}
        description="El asterisco marca lo obligatorio. Para saber dónde está afiliada la persona, consulte RUAF o ADRES."
      >
        {(close) => <AffiliationForm {...{ kind, record, employeeId }} onDone={close} />}
      </NewRecord>
      {support === null ? null : (
        <OpenRecordSupport {...{ employeeId }} section="social_security" item={kind} name={label} />
      )}
    </RowActions>
  );
}

const STATUS_TONE = {
  affiliated: 'success',
  pending: 'warning',
  not_applicable: 'neutral',
} as const;

function Affiliation(props: AffiliationProps): JSX.Element {
  const { kind, record } = props;
  const data = record.data ?? EMPTY;
  const { label, catalog } = SOCIAL_SECURITY[kind];
  const item = useCatalog(catalog).data?.items.find(({ code }) => code === data[kind].entity);
  return (
    <HrBlock
      card
      id={`afiliacion-${kind}`}
      title={label}
      status={
        <Badge tone={STATUS_TONE[data[kind].status]}>{AFFILIATION_STATUS[data[kind].status]}</Badge>
      }
    >
      <AffiliationFacts {...{ kind, data, item }} />
      {kind === 'risk' ? <RiskSteps risk={data.risk} hireDate={props.hireDate} /> : null}
      <EntityNotice kind={kind} item={item} />
      {kind === 'risk' && record.risk_problem !== null ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive bg-destructive/8 p-3 font-medium text-destructive"
        >
          {record.risk_problem}
        </p>
      ) : null}
      <AffiliationActions {...props} />
    </HrBlock>
  );
}

export function SocialSecurityTab(props: {
  readonly employeeId: string;
  readonly editable: boolean;
  /** Primer día de trabajo; viene de la ficha, que ya está en pantalla. */
  readonly hireDate: string;
}): JSX.Element {
  const { hireDate, ...context } = props;
  return (
    <RecordTab employeeId={context.employeeId} section="social_security">
      {(record) => (
        <div className="flex flex-col gap-5">
          {SOCIAL_SECURITY_KINDS.map((kind) => (
            <Affiliation key={kind} {...{ context, kind, record, hireDate }} />
          ))}
          <VoluntaryPlan context={context} version={record.version} data={record.data ?? EMPTY} />
        </div>
      )}
    </RecordTab>
  );
}
