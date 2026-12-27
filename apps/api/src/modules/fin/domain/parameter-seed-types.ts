import type { TaxGroup, TaxUnit } from '@arza/contracts';

interface SeedValue {
  readonly rate: string;
  readonly from: string;
  readonly basis: string;
  readonly tentative?: true;
}

export interface SeedParameter {
  readonly key: string;
  readonly label: string;
  readonly group: TaxGroup;
  readonly unit: TaxUnit;
  readonly annual?: true;
  readonly values: readonly SeedValue[];
}
