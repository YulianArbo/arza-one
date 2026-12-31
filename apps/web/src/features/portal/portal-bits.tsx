import {
  ACCEPTANCE_STATUSES,
  CONTRACT_STATUSES,
  DELIVERABLE_STATUSES,
  ENVELOPE_STATUSES,
  MILESTONE_STATUSES,
  PORTAL_SIGNABLE_LABELS,
  PQRSF_STATUSES,
  PROJECT_STATUSES,
  TICKET_STATUSES,
  type PortalSignature,
} from '@arza/contracts';
import { Badge, ProgressStrips } from '@arza/ui';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { formatDate } from '../../lib/format/date-time';

// Piezas comunes de las pantallas del portal del cliente (B30): estados con su tono, tarjetas que
// se abren y el avance. Diseñadas primero para celular (numeral 16.6).

export {
  ACCEPTANCE_STATUSES,
  CONTRACT_STATUSES,
  DELIVERABLE_STATUSES,
  ENVELOPE_STATUSES,
  MILESTONE_STATUSES,
  PORTAL_SIGNABLE_LABELS,
  PQRSF_STATUSES,
  PROJECT_STATUSES,
  TICKET_STATUSES,
};

type Tone = 'neutral' | 'success' | 'warning' | 'destructive' | 'info';

const TONES: Readonly<Record<string, Tone>> = {
  in_progress: 'info',
  at_risk: 'warning',
  paused: 'warning',
  closing: 'info',
  closed: 'neutral',
  pending: 'neutral',
  done: 'success',
  billable: 'success',
  delivered: 'info',
  accepted: 'success',
  returned: 'destructive',
  in_signature: 'warning',
  tacit: 'success',
  unanswered: 'warning',
  sent: 'warning',
  completed: 'success',
  rejected: 'destructive',
  expired: 'neutral',
  active: 'success',
  expiring: 'warning',
  terminated: 'neutral',
  new: 'info',
  assigned: 'info',
  waiting_customer: 'warning',
  resolved: 'success',
  filed: 'info',
  classified: 'info',
  responded: 'success',
};

/** El estado con su etiqueta y su tono. */
export function StatusBadge(props: {
  readonly status: string;
  readonly labels: Readonly<Record<string, string>>;
}): JSX.Element {
  return <Badge tone={TONES[props.status] ?? 'neutral'}>{props.labels[props.status] ?? '—'}</Badge>;
}

/** Tarjeta que se abre: toda la tarjeta es el enlace y se llena con el color de su sección. */
export function OpenCard(props: {
  readonly href: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="h-full overflow-hidden rounded-xl border bg-card">
      <Link
        href={props.href}
        className="arza-sweep flex h-full flex-col gap-2 rounded-xl p-4 -outline-offset-4 sm:p-6"
      >
        {props.children}
      </Link>
    </div>
  );
}

/** Barra de avance con su porcentaje en texto (no depende del color). */
export function Progress({
  percent,
  label,
}: {
  readonly percent: number;
  readonly label: string;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{percent} %</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="arza-progress"
      >
        <span style={{ width: `${String(percent)}%` }} />
      </div>
    </div>
  );
}

/** Una franja por firma, llenas las que ya están. Al lado va siempre `signatureLine`. */
export function SignatureStrips(props: { readonly signature: PortalSignature }): JSX.Element {
  const { signed, signers } = props.signature;
  return (
    <ProgressStrips
      label={signedText(props.signature)}
      strips={Array.from({ length: signers }, (_, index) => (index < signed ? 'done' : 'empty'))}
    />
  );
}

/** Una línea de dato: etiqueta y valor. */
export function Fact(props: { readonly label: string; readonly children: ReactNode }): JSX.Element {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 text-sm">
      <span className="text-muted-foreground">{props.label}</span>
      <span className="font-medium">{props.children}</span>
    </div>
  );
}

function signedText(signature: PortalSignature): string {
  return `${String(signature.signed)} de ${String(signature.signers)} firmas`;
}

/** Cómo va la firma, en una frase. */
export function signatureLine(signature: PortalSignature): string {
  const progress = signedText(signature);
  if (signature.status !== 'sent') return progress;
  return `${progress} · vence el ${formatDate(signature.expires_at.slice(0, 10))}`;
}
