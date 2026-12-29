import type {
  PurchaseOrderStatus,
  PurchaseRequestStatus,
  PurchaseTier,
  SupplierEvaluationResult,
  TravelStatus,
} from '@arza/contracts';

type Tone = 'neutral' | 'success' | 'warning' | 'destructive' | 'info';

// Textos de Compras (B33) en español de Colombia.

export const REQUEST_STATUS: Record<PurchaseRequestStatus, string> = {
  draft: 'Borrador',
  in_approval: 'En aprobación',
  approved: 'Aprobada',
  rejected: 'Rechazada',
  quoted: 'Cotizada',
  ordered: 'Ordenada',
  received: 'Recibida',
  closed: 'Cerrada',
};

export const REQUEST_TONES: Record<PurchaseRequestStatus, Tone> = {
  draft: 'neutral',
  in_approval: 'warning',
  approved: 'success',
  rejected: 'destructive',
  quoted: 'info',
  ordered: 'info',
  received: 'success',
  closed: 'neutral',
};

export const ORDER_STATUS: Record<PurchaseOrderStatus, string> = {
  issued: 'Emitida',
  received: 'Recibida',
  closed: 'Cerrada',
};

export const ORDER_TONES: Record<PurchaseOrderStatus, Tone> = {
  issued: 'info',
  received: 'success',
  closed: 'neutral',
};

export const TIER_LABELS: Record<PurchaseTier, string> = {
  low: 'Tramo bajo',
  mid: 'Tramo medio',
  high: 'Tramo alto (Dirección)',
};

export const TRAVEL_STATUS_LABELS: Record<TravelStatus, string> = {
  draft: 'Borrador',
  in_approval: 'En aprobación',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  legalized: 'Legalizado',
};

export const TRAVEL_TONES: Record<TravelStatus, Tone> = {
  draft: 'neutral',
  in_approval: 'warning',
  approved: 'success',
  rejected: 'destructive',
  legalized: 'info',
};

export const EVALUATION_KINDS = { selection: 'Selección', reevaluation: 'Reevaluación' } as const;

export const EVALUATION_RESULTS: Record<SupplierEvaluationResult, string> = {
  approved: 'Aprobado',
  conditional: 'Condicionado',
  rejected: 'No aprobado',
};

export const EVALUATION_TONES: Record<SupplierEvaluationResult, Tone> = {
  approved: 'success',
  conditional: 'warning',
  rejected: 'destructive',
};

export const CRITERIA_LABELS = {
  quality: 'Calidad',
  compliance: 'Cumplimiento',
  price: 'Precio',
  service: 'Servicio',
} as const;

/** «1 cotización» o «3 cotizaciones». */
export function quotesText(count: number): string {
  return count === 1 ? '1 cotización' : `${String(count)} cotizaciones`;
}

/** «4.25» → «4,25». */
export function scoreText(score: string): string {
  return score.replace('.', ',');
}
