'use client';

import { NEWS_CATEGORIES, type PublicEntry } from '@arza/contracts';
import { Badge, cn } from '@arza/ui';
import Image from 'next/image';
import type { JSX } from 'react';

import { formatDayOf } from '../../lib/format/date-time';
import { useImageUrl } from '../media/media-queries';
import { SiteBlocks } from './site-blocks';

// Un proyecto o una noticia como los ve el visitante (B49, E6); la vista previa usa lo mismo.

export function EntryImage(props: {
  readonly path: string;
  readonly alt: string;
  readonly className?: string;
}): JSX.Element | null {
  const url = useImageUrl(props.path);
  if (url === null) {
    return <div className={cn('aspect-video w-full rounded-lg bg-muted', props.className)} />;
  }
  return (
    <Image
      src={url}
      alt={props.alt}
      width={960}
      height={540}
      unoptimized
      className={cn('aspect-video w-full rounded-lg object-cover', props.className)}
    />
  );
}

type ArticleEntry = Pick<PublicEntry, 'title' | 'summary' | 'body' | 'category' | 'image_alt'> & {
  readonly published_at: string | null;
};

export function EntryArticle(props: {
  readonly entry: ArticleEntry;
  readonly imagePath: string | null;
}): JSX.Element {
  const { entry, imagePath } = props;
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        {entry.category === null ? null : (
          <Badge tone="info" className="w-fit">
            {NEWS_CATEGORIES[entry.category]}
          </Badge>
        )}
        <h1 className="text-title text-balance">{entry.title}</h1>
        <p className="text-xl text-muted-foreground">{entry.summary}</p>
        {entry.published_at === null ? null : (
          <p className="text-sm text-muted-foreground">{formatDayOf(entry.published_at)}</p>
        )}
      </header>
      {imagePath === null ? null : (
        <EntryImage path={imagePath} alt={entry.image_alt ?? ''} className="rounded-2xl" />
      )}
      <div className="text-lg">
        <SiteBlocks body={entry.body} />
      </div>
    </article>
  );
}
