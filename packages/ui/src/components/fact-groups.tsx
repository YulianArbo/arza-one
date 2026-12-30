import type { JSX, ReactNode } from 'react';

// Grupos de datos de una ficha (28/12/2026): etiqueta de apoyo y valor. Lo vacío se dice.

export interface Fact {
  readonly label: string;
  /** null, vacío o sin definir: «Sin registrar», en tono de aviso. */
  readonly value: ReactNode;
}

export interface FactGroup {
  readonly title?: string;
  readonly facts: readonly Fact[];
}

function isMissing(value: ReactNode): boolean {
  return value === null || value === undefined || value === '';
}

/** Lista de datos en columnas, sin título. */
export function FactList({ facts }: { readonly facts: readonly Fact[] }): JSX.Element {
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.5rem),1fr))] gap-x-6 gap-y-4">
      {facts.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-[0.8125rem] text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 font-medium wrap-anywhere">
            {isMissing(value) ? <span className="text-warning">Sin registrar</span> : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Varios grupos, cada uno con su título. */
export function FactGroups({ groups }: { readonly groups: readonly FactGroup[] }): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      {groups.map((group, index) => (
        <div key={group.title ?? index} className="flex flex-col gap-3">
          {group.title === undefined ? null : (
            <h3 className="text-base font-semibold">{group.title}</h3>
          )}
          <FactList facts={group.facts} />
        </div>
      ))}
    </div>
  );
}
