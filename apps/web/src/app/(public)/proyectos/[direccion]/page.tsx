import type { Metadata } from 'next';
import type { JSX } from 'react';

import {
  entryMetadata,
  renderEntryPage,
  type EntryPageProps,
} from '../../../../features/site/entry-page';

export function generateMetadata(props: EntryPageProps): Promise<Metadata> {
  return entryMetadata('project', props);
}

export default function Page(props: EntryPageProps): Promise<JSX.Element> {
  return renderEntryPage('project', props);
}
