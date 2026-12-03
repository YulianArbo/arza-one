import type { Metadata } from 'next';
import type { JSX } from 'react';

import { EntriesPage } from '../../../features/site/entry-list';

const TEXT = {
  title: 'Preguntas frecuentes',
  description: 'Respuestas a lo que más nos preguntan en ARZA TECH.',
};

export const metadata: Metadata = TEXT;

export default function Page(): JSX.Element {
  return <EntriesPage kind="faq" {...TEXT} />;
}
