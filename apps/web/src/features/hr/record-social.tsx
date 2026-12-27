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
import type { JSX } from 'react';
import type { z } from 'zod';

import { formatDate } from '../../lib/format/date-time';
import { NewRecord } from '../finance/ledger-ui';
import { useCatalog } from '../organization/queries';
import { HrSection } from './hr-dialog';
import { HrForm } from './hr-form';
import { useAffiliationFields } from './record-social-fields';
import { VoluntaryPlan } from './record-voluntary-plan';
import {
  emptyToNull,
  Facts,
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
}

function AffiliationFacts(props: {
  readonly kind: SocialSecurityKind;
  readonly data: SocialSecurityRecord;
  readonly item: CatalogItem | undefined;
}): JSX.Element {
  const { kind, data, item } = props;
  const { status, affiliated_on: date, coverage_starts_on: coverage, justification } = data[kind];
  const { risk_class: riskClass } = data.risk;
  return (
    <Facts
      rows={[
        ['Estado', AFFILIATION_STATUS[status]],
        ['Entidad', entityName(kind, data, item)],
        [kind === 'severance' ? 'Elegido el' : 'Afiliado el', date && formatDate(date)],
        ['Cobertura desde', coverage && formatDate(coverage)],
        ...(kind === 'risk'
          ? [['Clase de riesgo', riskClass && RISK_CLASSES[riskClass]] as const]
          : []),
        ...(status === 'not_applicable' ? [['Justificación', justification] as const] : []),
      ]}
    />
  );
}

function AffiliationActions({ context, kind, record }: AffiliationProps): JSX.Element {
  const { employeeId, editable } = context;
  const { label } = SOCIAL_SECURITY[kind];
  const support = record.data?.[kind].support_file_id ?? null;
  return (
    <div className="flex flex-wrap gap-2">
      <NewRecord
        allowed={editable}
        variant="outline"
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
    </div>
  );
}

function Affiliation(props: AffiliationProps): JSX.Element {
  const { kind, record } = props;
  const data = record.data ?? EMPTY;
  const { label, catalog } = SOCIAL_SECURITY[kind];
  const item = useCatalog(catalog).data?.items.find(({ code }) => code === data[kind].entity);
  return (
    <HrSection id={`afiliacion-${kind}`} title={label}>
      <AffiliationFacts {...{ kind, data, item }} />
      <EntityNotice kind={kind} item={item} />
      {kind === 'risk' && record.risk_problem !== null ? (
        <p role="alert" className="font-medium text-destructive">
          {record.risk_problem}
        </p>
      ) : null}
      <AffiliationActions {...props} />
    </HrSection>
  );
}

export function SocialSecurityTab(context: SectionContext): JSX.Element {
  return (
    <RecordTab employeeId={context.employeeId} section="social_security">
      {(record) => (
        <div className="flex flex-col gap-8">
          {SOCIAL_SECURITY_KINDS.map((kind) => (
            <Affiliation key={kind} context={context} kind={kind} record={record} />
          ))}
          <VoluntaryPlan context={context} version={record.version} data={record.data ?? EMPTY} />
        </div>
      )}
    </RecordTab>
  );
}
