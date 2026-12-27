import {
  taxParameterHistoryResponseSchema,
  taxParameterListResponseSchema,
  type TaxParameterHistoryResponse,
  type TaxParameterListResponse,
  type TaxUnit,
} from '@arza/contracts';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { useApiClient } from '../../lib/api/api-provider';
import { useAdminAction, type AdminAction } from '../administration/admin-action';
import { formatPesos, formatRate } from '../crm/labels';

// Consultas, acciones y formato de los parámetros tributarios y laborales (B23 y B52, etapa 5).

const TAX_KEY = ['finance', 'tax-parameters'] as const;

export function useTaxParameters(): UseQueryResult<TaxParameterListResponse> {
  const api = useApiClient();
  return useQuery({
    queryKey: TAX_KEY,
    queryFn: ({ signal }) =>
      api.get('/v1/finance/tax-parameters', { schema: taxParameterListResponseSchema, signal }),
  });
}

export function useTaxHistory(key: string): UseQueryResult<TaxParameterHistoryResponse> {
  const api = useApiClient();
  return useQuery({
    queryKey: [...TAX_KEY, key],
    queryFn: ({ signal }) =>
      api.get(`/v1/finance/tax-parameters/${encodeURIComponent(key)}/history`, {
        schema: taxParameterHistoryResponseSchema,
        signal,
      }),
  });
}

/** Acción auditada que refresca los parámetros y las cotizaciones, que usan el IVA vigente. */
export function useTaxAction<TArgs>(
  run: (args: TArgs, csrfToken: string) => Promise<unknown>,
  onSuccess?: () => void,
): AdminAction<TArgs, unknown> {
  return useAdminAction<TArgs, unknown>({
    run,
    invalidate: [TAX_KEY, ['crm']],
    reason: 'Estos valores se usan en las cotizaciones y en los pagos.',
    ...(onSuccess === undefined ? {} : { onSuccess }),
  });
}

/** El valor con su unidad: «19 %», «$ 1.750.905», «2 UVT». */
export function formatTaxValue(unit: TaxUnit, value: string): string {
  if (unit === 'cop') return formatPesos(value);
  const percent = formatRate(value);
  if (unit === 'percent') return percent;
  const number = percent.replace(' %', '');
  const suffixes = {
    per_thousand: 'por mil',
    uvt: 'UVT',
    smmlv: 'SMMLV',
    hours: 'horas',
    days: 'días',
  } as const;
  return `${number} ${suffixes[unit]}`;
}

/** Lo que la persona escribió, como lo recibe la API. En pesos, el punto separa los miles. */
export function typedValue(unit: TaxUnit, text: string): string {
  const clean = text.trim();
  return (unit === 'cop' ? clean.replaceAll('.', '') : clean).replace(',', '.');
}
