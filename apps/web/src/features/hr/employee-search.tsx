'use client';

import {
  employeeSearchResponseSchema,
  SEARCH_TOO_SHORT,
  searchEmployeesSchema,
  type EmployeeSearchResponse,
  type SearchEmployees,
} from '@arza/contracts';
import { useState } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { useAdminAction, type AdminAction } from '../administration/admin-action';

// Búsqueda de colaboradores sin lista abierta (B52): documento completo, o nombre y apellido.

export type FoundEmployee = EmployeeSearchResponse['data'][number];

export const NOT_FOUND = 'No encontramos a ningún colaborador con ese dato.';

interface EmployeeSearch {
  /** null antes de la primera búsqueda. */
  readonly results: readonly FoundEmployee[] | null;
  readonly problem: string | null;
  readonly action: AdminAction<SearchEmployees, EmployeeSearchResponse>;
  readonly search: (query: string) => void;
}

export function useEmployeeSearch(options: {
  readonly activeOnly: boolean;
  readonly onFound?: (results: readonly FoundEmployee[]) => void;
}): EmployeeSearch {
  const api = useApiClient();
  const [results, setResults] = useState<readonly FoundEmployee[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const action = useAdminAction<SearchEmployees, EmployeeSearchResponse>({
    run: (body, csrfToken) =>
      api.post('/v1/hr/employees/actions/search', {
        body,
        csrfToken,
        schema: employeeSearchResponseSchema,
      }),
    invalidate: [],
    onSuccess: ({ data }) => {
      setResults(data);
      options.onFound?.(data);
    },
  });
  const search = (query: string): void => {
    const input = searchEmployeesSchema.safeParse({ query, active_only: options.activeOnly });
    setResults(null);
    setProblem(input.success ? null : SEARCH_TOO_SHORT);
    if (input.success) action.execute(input.data);
  };
  return { results, problem, action, search };
}

/** «Cargo · Sede · documento terminado en 4050». */
export function describeEmployee(employee: FoundEmployee): string {
  const { position, site, document_last4: last4 } = employee;
  return [position, site, last4 === null ? null : `documento terminado en ${last4}`]
    .filter((part) => part !== null)
    .join(' · ');
}
