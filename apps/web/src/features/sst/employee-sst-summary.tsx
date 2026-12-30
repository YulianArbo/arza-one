'use client';

import {
  APTITUDE_CONCEPTS,
  EXAM_KINDS,
  sstEmployeeSummarySchema,
  type SstEmployeeSummary,
  type SstInduction,
  type SstMedicalStatus,
} from '@arza/contracts';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { HrBlock, HrNote } from '../hr/hr-block';
import { HrActionButton } from '../hr/hr-dialog';
import { usePermissions } from '../session/permissions';
import { PpeStatusList, RiskList } from './my-sst-position';

// Resumen de SST en la ficha (B51, E7.2, decisión 62): se abre a pedido porque, para quien tiene
// `sst.medical.read`, la consulta del concepto y las restricciones queda en la auditoría. Nunca
// muestra incidentes ni quejas.

function inductionText(induction: SstInduction | null): string {
  if (induction === null) return 'La ficha no tiene tarea de inducción en SST.';
  if (induction.done_on === null) return `Pendiente · vence ${formatDate(induction.due_on)}`;
  const support = induction.has_support ? ' · con soporte' : ' · sin soporte';
  return `Realizada el ${formatDate(induction.done_on)}${support}`;
}

function nextExamText(medical: SstMedicalStatus): string {
  const last = `Última evaluación: ${formatDate(medical.last_exam_on)}`;
  if (medical.next_due_on === null) return `${last} · sin próxima fecha`;
  const soon = medical.due_soon ? ' (vence pronto)' : '';
  return `${last} · próxima: ${formatDate(medical.next_due_on)}${soon}`;
}

function MedicalStatus({ medical }: { readonly medical: SstMedicalStatus | null }): JSX.Element {
  if (medical === null) return <p>Aún no hay evaluaciones médicas registradas.</p>;
  return (
    <div className="flex flex-col gap-1">
      <p className="font-semibold">
        {EXAM_KINDS[medical.kind]} · {medical.provider}
      </p>
      <p>{nextExamText(medical)}</p>
      {medical.concept === null ? null : (
        <p>
          Concepto: <strong>{APTITUDE_CONCEPTS[medical.concept]}</strong>
        </p>
      )}
      {medical.restrictions === null ? null : <p>Restricciones: {medical.restrictions}</p>}
    </div>
  );
}

function SummaryView({ summary }: { readonly summary: SstEmployeeSummary }): JSX.Element {
  return (
    <div className="arza-reveal flex flex-col gap-4">
      <h3 className="text-base font-semibold">Peligros de los cargos de la persona</h3>
      <RiskList
        items={summary.risks}
        empty="No hay peligros registrados para los cargos y la sede de la persona."
      />
      <h3 className="text-base font-semibold">Elementos de protección</h3>
      <PpeStatusList
        items={summary.ppe}
        empty="Los cargos de la persona no tienen elementos de protección definidos."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border bg-card p-4 sm:p-6">
          <h3 className="text-base font-semibold">Inducción en SST</h3>
          <p>{inductionText(summary.induction)}</p>
        </div>
        <div className="flex flex-col gap-2 rounded-xl border bg-card p-4 sm:p-6">
          <h3 className="text-base font-semibold">Evaluación médica</h3>
          <MedicalStatus medical={summary.medical} />
        </div>
      </div>
    </div>
  );
}

export function EmployeeSstSummary({
  employeeId,
}: {
  readonly employeeId: string;
}): JSX.Element | null {
  const api = useApiClient();
  const { can } = usePermissions();
  const [summary, setSummary] = useState<SstEmployeeSummary | null>(null);
  if (!can('sst.read')) return null;
  const medical = can('sst.medical.read');
  return (
    <HrBlock id="resumen-sst" title="Seguridad y salud en el trabajo">
      <HrNote>
        {medical
          ? 'Incluye el concepto de aptitud: la consulta queda registrada.'
          : 'Sin el concepto de aptitud ni las restricciones.'}
      </HrNote>
      <HrActionButton
        label="Ver resumen de SST"
        pendingLabel="Abriendo…"
        variant="primary"
        run={async (csrfToken) => {
          const result = await api.post(`/v1/sst/employees/${employeeId}/summary`, {
            body: {},
            csrfToken,
            schema: sstEmployeeSummarySchema,
          });
          setSummary(result);
        }}
      />
      {summary === null ? null : <SummaryView summary={summary} />}
    </HrBlock>
  );
}
