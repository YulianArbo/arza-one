import type { Metadata } from 'next';
import type { JSX } from 'react';

import { EntriesPage } from '../../../features/site/entry-list';

const TEXT = {
  title: 'Noticias y publicaciones',
  description: 'Novedades, eventos, ofertas y publicaciones de ARZA TECH.',
};

export const metadata: Metadata = TEXT;

export default function Page(): JSX.Element {
  return <EntriesPage kind="news" {...TEXT} />;
}
