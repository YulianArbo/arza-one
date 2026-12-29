'use client';

import { FORM_FLOWS, FORM_TEMPLATE_STATUSES, type FormTemplateSummary } from '@arza/contracts';
import { Badge, buttonVariants, EmptyState, FactList } from '@arza/ui';
import { FileSpreadsheet } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { OpenRecord } from '../../components/record-parts';
import { ActionIcon } from '../../lib/ui/action-icon';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { CheckboxField } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import {
  NEW_FORM_PATH,
  OUTPUT_TEMPLATES_PATH,
  RECORDS_PATH,
  TEMPLATE_STATUS_TONES,
  fillPath,
  formPath,
} from './labels';
import { useFormTemplates } from './queries';

// Formatos digitales (B20, capítulo 18, forma B): cada versión con su estado, quién aprueba sus
// registros y, si está publicado, el enlace para diligenciarlo.

function canFill(template: FormTemplateSummary): boolean {
  return (
    template.status === 'published' &&
    template.fill_mode === 'manual' &&
    template.entity_type !== 'doc_version'
  );
}

function approvalText(template: FormTemplateSummary): string {
  if (template.fill_mode === 'system') return 'Lo llena la plataforma';
  return template.workflow_key === null ? 'Sin aprobación' : FORM_FLOWS[template.workflow_key];
}

function templateRow(template: FormTemplateSummary, fills: boolean): HrRow {
  const fillable = fills && canFill(template);
  return {
    code: template.code,
    title: template.name,
    detail: `Versión ${String(template.form_version)} · ${String(template.field_count)} campos`,
    status: (
      <Badge tone={TEMPLATE_STATUS_TONES[template.status]}>
        {FORM_TEMPLATE_STATUSES[template.status]}
      </Badge>
    ),
    mark: template.status,
    content: (
      <>
        <FactList facts={[{ label: 'Aprobación', value: approvalText(template) }]} />
        <RowActions>
          {fillable ? <OpenRecord href={fillPath(template.id)} label="Diligenciar" /> : null}
          <OpenRecord
            href={formPath(template.id)}
            label="Abrir el formato"
            variant={fillable ? 'outline' : 'primary'}
          />
        </RowActions>
      </>
    ),
  };
}

function Templates(props: {
  readonly templates: readonly FormTemplateSummary[];
  readonly showRetired: boolean;
}): JSX.Element {
  const fills = usePermissions().can('doc.form_record.create');
  const shown = props.templates.filter((t) => props.showRetired || t.status !== 'retired');
  if (shown.length === 0) {
    return (
      <EmptyState
        icon={<FileSpreadsheet />}
        title="No hay formatos digitales"
        description="Calidad diseña los formatos a partir de los FT del Listado Maestro."
      />
    );
  }
  return (
    <HrRows
      label="Formatos digitales"
      items={shown}
      empty=""
      keyOf={(template) => template.id}
      rowOf={(template) => templateRow(template, fills)}
    />
  );
}

function ListLinks(): JSX.Element {
  const manages = usePermissions().can('doc.form_template.manage');
  return (
    <RowActions>
      {manages ? (
        <Link href={NEW_FORM_PATH} className={buttonVariants()}>
          <ActionIcon label="Nuevo formato" />
          Nuevo formato
        </Link>
      ) : null}
      <Link href={RECORDS_PATH} className={buttonVariants({ variant: 'outline' })}>
        <ActionIcon label="Registros diligenciados" />
        Registros diligenciados
      </Link>
      {manages ? (
        <Link href={OUTPUT_TEMPLATES_PATH} className={buttonVariants({ variant: 'outline' })}>
          <ActionIcon label="Plantillas de salida" />
          Plantillas de salida
        </Link>
      ) : null}
    </RowActions>
  );
}

export function TemplateList(): JSX.Element {
  const [showRetired, setShowRetired] = useState(false);
  const templates = useFormTemplates();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Formatos digitales"
        description="Los formatos del SGC para diligenciar en pantalla, con su aprobación y su PDF con el encabezado institucional."
      />
      <ListLinks />
      <CheckboxField
        id="formatos-retirados"
        label="Ver también las versiones retiradas"
        checked={showRetired}
        onChange={setShowRetired}
      />
      <QueryState query={templates} loadingLabel="Cargando los formatos">
        {(data) => <Templates templates={data.data} showRetired={showRetired} />}
      </QueryState>
    </div>
  );
}
