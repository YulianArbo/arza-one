import type { CatalogItemDetails } from '@arza/contracts';

// Forma de un catálogo con el que nace cada empresa (B12, capítulo 12.1).

export interface SeedCatalog {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  /** Entidad que publica la lista y su fecha de corte; no la llevan las listas propias. */
  readonly source?: { readonly name: string; readonly date: string };
  readonly items: readonly (readonly [code: string, label: string, details?: CatalogItemDetails])[];
}
