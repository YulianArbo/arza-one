'use client';

import type { AccessReviewResponse } from '@arza/contracts';
import { Badge, Button, FactList } from '@arza/ui';
import { Printer } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { RecordTable } from '../../components/record-table';
import { formatDateTime } from '../../lib/format/date-time';
import { HrNote, type HrRow } from '../hr/hr-block';
import { ReportExport } from '../reports/report-export';
import { USER_KIND_LABELS, USER_STATUS_LABELS, personName } from './labels';
import { useAccessReview } from './queries';
import { QueryState } from './query-state';

function Totals({ report }: { readonly report: AccessReviewResponse }): JSX.Element {
  const items = [
    { label: 'Cuentas', value: report.totals.users },
    { label: 'Activas', value: report.totals.active },
    { label: `Sin uso en ${String(report.unused_days)} días`, value: report.totals.unused },
    { label: 'Sin roles', value: report.totals.without_roles },
    { label: 'Internas sin segundo factor', value: report.totals.without_second_factor },
  ];
  return (
    <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl border bg-card p-5">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="font-heading text-2xl font-bold">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

type ReviewUser = AccessReviewResponse['users'][number];

function SecondFactor({ user }: { readonly user: ReviewUser }): JSX.Element {
  return user.second_factor ? (
    <Badge tone="success">Activo</Badge>
  ) : (
    <Badge tone="warning">Sin configurar</Badge>
  );
}

const rolesOf = (user: ReviewUser): string =>
  user.roles.map((role) => role.name).join(', ') || 'Sin roles';

function LastLogin({ user }: { readonly user: ReviewUser }): JSX.Element {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {formatDateTime(user.last_login_at)}
      {user.unused ? <Badge tone="warning">Sin uso</Badge> : null}
    </span>
  );
}

function reviewCells(user: ReviewUser): ReactNode[] {
  return [
    <span key="person">
      <span className="font-medium">{personName(user)}</span>
      <span className="block text-xs text-muted-foreground">{user.email}</span>
    </span>,
    USER_KIND_LABELS[user.kind],
    USER_STATUS_LABELS[user.status],
    rolesOf(user),
    <SecondFactor key="factor" user={user} />,
    <LastLogin key="login" user={user} />,
  ];
}

function reviewRow(user: ReviewUser): HrRow {
  return {
    title: personName(user),
    detail: user.email,
    status: (
      <Badge tone={user.unused ? 'warning' : 'neutral'}>
        {user.unused ? 'Sin uso' : USER_STATUS_LABELS[user.status]}
      </Badge>
    ),
    content: (
      <FactList
        facts={[
          { label: 'Tipo', value: USER_KIND_LABELS[user.kind] },
          { label: 'Estado', value: USER_STATUS_LABELS[user.status] },
          { label: 'Roles vigentes', value: rolesOf(user) },
          { label: 'Segundo factor', value: <SecondFactor user={user} /> },
          { label: 'Último ingreso', value: <LastLogin user={user} /> },
        ]}
      />
    ),
  };
}

const HEADERS = ['Persona', 'Tipo', 'Estado', 'Roles vigentes', 'Segundo factor', 'Último ingreso'];
const CAPTION =
  'Revise que cada persona tenga solo los roles que necesita y retire las cuentas sin uso.';

function Report({ report }: { readonly report: AccessReviewResponse }): JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <p className="text-sm text-muted-foreground">
          Generado el {formatDateTime(report.generated_at)}
        </p>
        <div className="flex flex-wrap items-start gap-2">
          <ReportExport report="access_review" />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              window.print();
            }}
          >
            <Printer aria-hidden="true" />
            Imprimir o guardar en PDF
          </Button>
        </div>
      </div>
      <Totals report={report} />
      <HrNote>{CAPTION}</HrNote>
      <RecordTable
        label="Cuentas por revisar"
        headers={HEADERS}
        items={report.users}
        keyOf={(user) => user.id}
        cellsOf={reviewCells}
        rowOf={reviewRow}
      />
    </div>
  );
}

/** Informe de revisión de accesos para la Dirección (iam.access_review.read). */
export function AccessReviewPanel(): JSX.Element {
  const report = useAccessReview();
  return (
    <QueryState query={report} loadingLabel="Preparando el informe">
      {(data) => <Report report={data} />}
    </QueryState>
  );
}
