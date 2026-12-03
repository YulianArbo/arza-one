import type { Metadata } from 'next';
import type { JSX } from 'react';

import { EntriesPage } from '../../../features/site/entry-list';

const TEXT = {
  title: 'Proyectos',
  description: 'Proyectos que nuestros clientes nos autorizaron mostrar y productos propios.',
};

export const metadata: Metadata = TEXT;

export default function Page(): JSX.Element {
  return <EntriesPage kind="project" {...TEXT} />;
}
