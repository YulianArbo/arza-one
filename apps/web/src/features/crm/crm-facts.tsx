import { FactList, HighlightCard } from '@arza/ui';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

// Datos de una ficha del CRM (B22, numeral 16.3): pares de término y valor en una tarjeta.

export type Fact = readonly [term: string, value: ReactNode];

export function FactsCard(props: {
  readonly title: string;
  readonly facts: readonly Fact[];
}): JSX.Element {
  return (
    <HighlightCard title={props.title}>
      <FactList facts={props.facts.map(([label, value]) => ({ label, value }))} />
    </HighlightCard>
  );
}

/** Enlace dentro de una ficha, como el cliente o el prospecto de origen. */
export function factLink(href: string, text: string): JSX.Element {
  return (
    <Link key={href} href={href} className="text-primary underline-offset-4 hover:underline">
      {text}
    </Link>
  );
}
