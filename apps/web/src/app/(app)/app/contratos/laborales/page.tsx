import type { Metadata } from 'next';
import type { JSX } from 'react';

import { LaborContractList } from '../../../../../features/contracts/labor-contract-list';
import { RequirePermission } from '../../../../../features/session/permissions';

export const metadata: Metadata = { title: 'Contratos laborales' };

export default function LaborContractsPage(): JSX.Element {
  return (
    <RequirePermission anyOf={['hr.contract.read']}>
      <LaborContractList />
    </RequirePermission>
  );
}
