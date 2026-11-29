'use client';

import {
  orgChartListResponseSchema,
  orgChartSchema,
  type OrgChart,
  type OrgChartListResponse,
  type SaveOrgChartRequest,
} from '@arza/contracts';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { useApiClient } from '../../lib/api/api-provider';
import { useAdminAction, type AdminAction } from '../administration/admin-action';
import { CORE_KEYS } from './queries';

// Consultas del organigrama como diagrama (B49, E4). La API revisa el permiso en cada una.

const KEYS = {
  list: ['core', 'org-charts'] as const,
  chart: (id: string) => ['core', 'org-charts', id] as const,
};

export function useOrgCharts(): UseQueryResult<OrgChartListResponse> {
  const api = useApiClient();
  return useQuery({
    queryKey: KEYS.list,
    queryFn: ({ signal }) =>
      api.get('/v1/org-charts', { schema: orgChartListResponseSchema, signal }),
  });
}

export function useOrgChart(id: string): UseQueryResult<OrgChart> {
  const api = useApiClient();
  return useQuery({
    queryKey: KEYS.chart(id),
    queryFn: ({ signal }) => api.get(`/v1/org-charts/${id}`, { schema: orgChartSchema, signal }),
  });
}

/** Guarda la vista entera con la versión que la persona vio (If-Match). */
export function useSaveOrgChart(
  chart: { readonly id: string; readonly version: number },
  onSaved: () => void,
): AdminAction<SaveOrgChartRequest, unknown> {
  const api = useApiClient();
  return useAdminAction<SaveOrgChartRequest, unknown>({
    run: (body, csrfToken) =>
      api.put(`/v1/org-charts/${chart.id}`, { body, version: chart.version, csrfToken }),
    invalidate: [KEYS.list, KEYS.chart(chart.id), CORE_KEYS.positions],
    onSuccess: onSaved,
  });
}
