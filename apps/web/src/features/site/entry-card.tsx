import { NEWS_CATEGORIES, type PublicEntrySummary } from '@arza/contracts';
import Link from 'next/link';
import type { JSX } from 'react';

import { formatDayOf } from '../../lib/format/date-time';
import { cssVars } from './css-vars';
import { EntryImage } from './entry-article';
import { SITE_ENTRY_PATHS, entryImagePath } from './site-content';
import { SitePhoto, SiteStripe, type SitePhotoName } from './site-photo';

// Una publicación en la vitrina («Retícula viva», 12/2026): su imagen o, si no tiene, una portada
// tipo afiche según la clase; el título y, debajo, la categoría y la fecha.

interface CoverPoster {
  readonly phrase: string;
  readonly photo: SitePhotoName;
  readonly color: string;
  readonly stripe: readonly [string, string];
}

const NAVY = 'var(--site-navy)';
const SUPPORT = 'var(--site-support)';
const BLUE = 'var(--site-blue)';

const UPDATE: CoverPoster = {
  phrase: 'Lo nuevo de ARZA ONE.',
  photo: 'codigo',
  color: NAVY,
  stripe: [SUPPORT, BLUE],
};

const POSTERS = {
  update: UPDATE,
  event: { phrase: 'Nos vemos allí.', photo: 'talento', color: SUPPORT, stripe: [NAVY, BLUE] },
  offer: { phrase: 'Para su empresa.', photo: 'socios', color: BLUE, stripe: ['#2e77ff', NAVY] },
  publication: { phrase: 'Para leer.', photo: 'agenda', color: BLUE, stripe: ['#2e77ff', NAVY] },
  project: { phrase: 'Hecho y entregado.', photo: 'equipo', color: SUPPORT, stripe: [NAVY, BLUE] },
  faq: UPDATE,
} as const satisfies Record<string, CoverPoster>;

function posterOf(entry: PublicEntrySummary): CoverPoster {
  if (entry.kind === 'news') return POSTERS[entry.category ?? 'update'];
  return POSTERS[entry.kind];
}

function Cover({ entry }: { readonly entry: PublicEntrySummary }): JSX.Element {
  const poster = posterOf(entry);
  return (
    <div data-enter="photo" className="site-cover">
      <div className="site-cover-inner" style={cssVars({ '--poster': poster.color })}>
        {entry.image_alt === null ? (
          <>
            <SiteStripe colors={poster.stripe} />
            <b aria-hidden="true">{poster.phrase}</b>
            <SitePhoto name={poster.photo} sizes="(min-width: 64rem) 40vw, 70vw" decorative />
          </>
        ) : (
          <EntryImage
            path={entryImagePath(entry.id)}
            alt={entry.image_alt}
            className="aspect-auto h-full rounded-none"
          />
        )}
      </div>
    </div>
  );
}

export function EntryCard({ entry }: { readonly entry: PublicEntrySummary }): JSX.Element {
  return (
    <article className="site-post">
      <Cover entry={entry} />
      <h3 className="text-xl leading-snug sm:text-2xl">
        <Link
          href={`${SITE_ENTRY_PATHS[entry.kind]}/${entry.slug}`}
          className="site-link after:absolute after:inset-0"
        >
          {entry.title}
        </Link>
      </h3>
      <p className="site-num flex gap-2.5 text-[0.8125rem] text-muted-foreground">
        {entry.category === null ? null : <span>{NEWS_CATEGORIES[entry.category]}</span>}
        {entry.kind === 'project' ? <span>Proyecto</span> : null}
        <span>{formatDayOf(entry.published_at)}</span>
      </p>
      <p className="max-w-[65ch] text-[0.9375rem] text-muted-foreground">{entry.summary}</p>
    </article>
  );
}
