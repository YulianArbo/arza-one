import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { JSX } from 'react';

import { PublicPageView } from '../../../features/site/public-content';
import { isPublishedPage, loadPublishedPage } from '../../../features/site/published-page';
import { loadWebEnv } from '../../../lib/config/web-env';

// Páginas institucionales administrables (B41, ficha 17.18), como «Nosotros». Las direcciones de la
// plataforma tienen su propia ruta y no se pueden usar para una página (RESERVED_PAGE_SLUGS).
// Una dirección que no corresponde a una página publicada responde 404.

interface Props {
  readonly params: Promise<{ pagina: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await loadPublishedPage(loadWebEnv().API_URL, (await params).pagina);
  if (page === null) return {};
  return { title: page.title, ...(page.summary === null ? {} : { description: page.summary }) };
}

export default async function InstitutionalPage({ params }: Props): Promise<JSX.Element> {
  const slug = (await params).pagina;
  if (!(await isPublishedPage(loadWebEnv().API_URL, slug))) notFound();
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-16">
      <PublicPageView slug={slug} />
    </section>
  );
}
