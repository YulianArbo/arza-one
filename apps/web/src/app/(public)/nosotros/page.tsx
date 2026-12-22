import type { Metadata } from 'next';
import type { JSX } from 'react';

import { ABOUT_SLUG } from '../../../features/site/about-content';
import { AboutPage } from '../../../features/site/about-page';
import { loadPublishedPage } from '../../../features/site/published-page';
import { loadWebEnv } from '../../../lib/config/web-env';

export const metadata: Metadata = {
  title: 'Nosotros',
  description:
    'ARZA TECH S.A.S.: la historia, la misión, la visión y los valores de una fábrica de software y consultora de transformación digital en Bogotá.',
};

// El diseño es fijo; la historia se puede cambiar sin programar, publicando una página con la
// dirección «nosotros» en «Sitio web › Páginas».
export default async function Page(): Promise<JSX.Element> {
  const page = await loadPublishedPage(loadWebEnv().API_URL, ABOUT_SLUG);
  return <AboutPage story={page?.body ?? null} />;
}
