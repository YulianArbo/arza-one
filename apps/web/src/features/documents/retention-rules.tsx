'use client';

import { RETENTION_DISPOSITIONS, type RetentionRule } from '@arza/contracts';
import { Badge, buttonVariants, EmptyState, FactList } from '@arza/ui';
import { Archive } from 'lucide-react';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { ConfirmActionButton } from '../../components/confirm-action-button';
import { PageHeader } from '../../components/app-shell/page-header';
import { RecordTable } from '../../components/record-table';
import { ActionIcon } from '../../lib/ui/action-icon';
import { FormError } from '../access/form-alert';
import { QueryState } from '../administration/query-state';
import { RowActions, type HrRow } from '../hr/hr-block';
import { ActiveBadge, RecordDialog } from '../organization/record-dialog';
import { DISPOSITIONS_PATH, documentPath, retentionYears } from './labels';
import {
  useRetentionRules,
  useToggleRetentionRule,
  useUnassignedDocuments,
} from './retention-queries';
import { RuleForm } from './retention-rule-form';

// Tabla de retención (B21, RE-SGC-005): cada serie con sus años en el archivo de gestión y en el
// central, su disposición final y cuántos documentos toma. Los documentos sin regla deben quedar
// en cero (capítulo 18.2, paso 4).

function target(rule: RetentionRule): string {
  const parts = [
    rule.doc_type === null ? null : `${rule.doc_type} · ${rule.doc_type_label ?? ''}`,
    rule.process === null ? null : rule.process.name,
  ].filter((part) => part !== null);
  return parts.join(' del proceso ');
}

function RuleActions(props: {
  readonly rule: RetentionRule;
  readonly onToggle: (rule: RetentionRule) => void;
}): JSX.Element {
  const { rule } = props;
  const toggle = rule.is_active ? 'Desactivar' : 'Activar';
  return (
    <RowActions>
      <RecordDialog
        triggerLabel="Editar"
        triggerAriaLabel={`Editar ${rule.code}`}
        variant="outline"
        title={`Editar ${rule.code} · ${rule.name}`}
        description="El código no cambia. Los cambios quedan en la auditoría."
      >
        {(close) => <RuleForm rule={rule} onSaved={close} />}
      </RecordDialog>
      <ConfirmActionButton
        size="sm"
        label={toggle}
        title={`¿${toggle} la regla ${rule.code}?`}
        description={
          rule.is_active
            ? 'Sus documentos tomarán otra regla de su tipo o su proceso, si existe.'
            : 'Vuelve a aplicarse a los documentos de su tipo y su proceso.'
        }
        confirmLabel={`Sí, ${toggle.toLowerCase()}`}
        disabled={false}
        onConfirm={() => {
          props.onToggle(rule);
        }}
      />
    </RowActions>
  );
}

type Toggle = (rule: RetentionRule) => void;

function DispositionBadge({ rule }: { readonly rule: RetentionRule }): JSX.Element {
  return (
    <Badge tone={rule.disposition === 'destroy' ? 'warning' : 'info'}>
      {RETENTION_DISPOSITIONS[rule.disposition]}
    </Badge>
  );
}

function ruleCells(rule: RetentionRule, onToggle: Toggle): readonly ReactNode[] {
  return [
    <span key="codigo" className="font-medium">
      {rule.code}
    </span>,
    <div key="serie">
      <p>{rule.name}</p>
      <p className="text-xs text-muted-foreground">{target(rule)}</p>
    </div>,
    retentionYears(rule.active_years, rule.archive_years),
    <DispositionBadge key="al-vencer" rule={rule} />,
    rule.documents,
    <ActiveBadge key="estado" active={rule.is_active} />,
    <RuleActions key="acciones" rule={rule} onToggle={onToggle} />,
  ];
}

function ruleRow(rule: RetentionRule, onToggle: Toggle): HrRow {
  return {
    code: rule.code,
    title: rule.name,
    detail: target(rule),
    status: <ActiveBadge active={rule.is_active} />,
    mark: String(rule.is_active),
    content: (
      <>
        <FactList
          facts={[
            { label: 'Conservación', value: retentionYears(rule.active_years, rule.archive_years) },
            { label: 'Al vencer', value: RETENTION_DISPOSITIONS[rule.disposition] },
            { label: 'Documentos', value: rule.documents },
          ]}
        />
        <RuleActions rule={rule} onToggle={onToggle} />
      </>
    ),
  };
}

function Rules(props: {
  readonly rules: readonly RetentionRule[];
  readonly onToggle: (rule: RetentionRule) => void;
}): JSX.Element {
  if (props.rules.length === 0) {
    return (
      <EmptyState
        icon={<Archive />}
        title="Todavía no hay reglas de retención"
        description="Agregue las series del RE-SGC-005, o cárguelas todas con el comando pnpm doc:importar-retencion."
      />
    );
  }
  return (
    <RecordTable
      label="Tabla de retención"
      headers={[
        'Código',
        'Serie y a qué se aplica',
        'Conservación',
        'Al vencer',
        'Documentos',
        'Estado',
        '',
      ]}
      items={props.rules}
      keyOf={(rule) => rule.id}
      cellsOf={(rule) => ruleCells(rule, props.onToggle)}
      rowOf={(rule) => ruleRow(rule, props.onToggle)}
    />
  );
}

function UnassignedList(): JSX.Element {
  const list = useUnassignedDocuments();
  return (
    <QueryState query={list} loadingLabel="Cargando los documentos sin regla">
      {(data) => (
        <ul className="mt-2 flex flex-col gap-1">
          {data.data.map((row) => (
            <li key={row.id}>
              <Link href={documentPath(row.id)} className="text-primary hover:underline">
                {row.code}
              </Link>{' '}
              · {row.title}
            </li>
          ))}
        </ul>
      )}
    </QueryState>
  );
}

/** Los documentos que aún no tienen regla, para corregirlos (evidencia del capítulo 18.2). */
function Unassigned({ total }: { readonly total: number }): JSX.Element {
  if (total === 0) {
    return (
      <p className="text-sm" role="status">
        Todos los documentos tienen su regla de retención.
      </p>
    );
  }
  return (
    <details className="rounded-xl border bg-card p-4 text-sm">
      <summary className="cursor-pointer font-medium">
        {total === 1 ? 'Un documento no tiene' : `${String(total)} documentos no tienen`} regla de
        retención
      </summary>
      <UnassignedList />
    </details>
  );
}

export function RetentionRules(): JSX.Element {
  const rules = useRetentionRules();
  const toggle = useToggleRetentionRule();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Tabla de retención"
        description="RE-SGC-005: cuánto tiempo se conserva cada serie de documentos y qué pasa al vencer. Cada documento toma la regla de su tipo y su proceso; la más específica gana."
      />
      <RowActions>
        <RecordDialog
          triggerLabel="Agregar una regla"
          title="Agregar una regla de retención"
          description="Elija el tipo de documento, el proceso o los dos."
        >
          {(close) => <RuleForm rule={null} onSaved={close} />}
        </RecordDialog>
        <Link href={DISPOSITIONS_PATH} className={buttonVariants({ variant: 'outline' })}>
          <ActionIcon label="Ver la disposición final" />
          Ver la disposición final
        </Link>
      </RowActions>
      {toggle.error === null ? null : <FormError error={toggle.error} />}
      {toggle.dialog}
      <QueryState query={rules} loadingLabel="Cargando la tabla de retención">
        {(data) => (
          <div className="flex flex-col gap-5">
            <Unassigned total={data.unassigned_documents} />
            <Rules rules={data.data} onToggle={toggle.execute} />
          </div>
        )}
      </QueryState>
    </div>
  );
}
