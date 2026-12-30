import { mockApi, mockSession } from './support/api-mock';
import { accessibilityViolations, expect, test } from './support/fixtures';

// Proyectos y noticias del sitio (B49, E6): la portada con contenido publicado y la pantalla donde
// se redacta, se revisa y se publica. Datos ficticios.

const PUBLISHED = {
  id: '01999a00-0000-7000-8000-00000000e601',
  kind: 'news',
  slug: 'feria-ficticia',
  title: 'Feria ficticia de tecnología',
  summary: 'Estaremos en una feria de ejemplo con nuestros productos propios.',
  category: 'event',
  image_alt: null,
  published_at: '2026-11-22T15:00:00.000Z',
};

const IN_REVIEW = {
  ...PUBLISHED,
  body: 'Texto de la noticia.\n\n## Programa\n\n- Apertura\n- Cierre\n\n[video:arza-one]',
  sort_order: 100,
  image_file_id: null,
  client: null,
  client_authorized_on: null,
  client_authorization_file_id: null,
  status: 'in_review',
  drafted_by: { id: '01999a00-0000-7000-8000-00000000e609', name: 'Persona ficticia' },
  approved_by: null,
  published_at: null,
  version: 2,
};

test('la portada muestra lo publicado y el marco ocupa hasta 1.240 px', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await mockSession(page, 'none');
  await mockApi(page, { '/v1/public/entries': { body: { data: [PUBLISHED] } } });
  await page.goto('/');
  const link = page.locator('#publicaciones').getByRole('link', { name: PUBLISHED.title }).first();
  await expect(link).toHaveAttribute('href', '/noticias/feria-ficticia');
  expect((await page.locator('#publicaciones > .site-frame').boundingBox())?.width).toBe(1240);
  expect(await accessibilityViolations(page)).toEqual([]);
});

test('la administración de noticias permite revisar con vista previa', async ({ page }) => {
  await mockApi(page, { '/v1/site/entries': { body: { data: [IN_REVIEW] } } });
  await page.goto('/app/sitio-web/noticias');
  await expect(page.getByText('En revisión')).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await page.getByRole('button', { name: new RegExp(`^${PUBLISHED.title}`, 'u') }).click();
  expect(await accessibilityViolations(page)).toEqual([]);
  await page.getByRole('button', { name: `Vista previa de ${PUBLISHED.title}` }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Programa' })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  // El video no se descarga ni arranca hasta que se pide.
  await page.getByRole('button', { name: /Vea ARZA ONE con YU/u }).click();
  await expect(page.locator('video')).toHaveAttribute('controls', '');
  await expect(page.locator('video track')).toHaveCount(2);
});

test('el chat público responde en un celular y lleva a la PQRSF', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await mockSession(page, 'none');
  const { id, slug, title, summary } = PUBLISHED;
  const results = [{ id, kind: 'news', slug, title, summary }];
  await mockApi(page, {
    '/v1/public/chat': { body: { text: null, rehearsal: false, results } },
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir el chat con YU' }).click();
  const chat = page.getByRole('dialog', { name: 'YU' });
  await chat.getByLabel('Escriba su pregunta').fill('¿Habrá alguna feria?');
  await chat.getByLabel('Escriba su pregunta').press('Enter');
  await expect(chat.getByRole('link', { name: title })).toBeVisible();
  await page.mouse.move(0, 0);
  expect(await accessibilityViolations(page)).toEqual([]);
  await chat.getByRole('link', { name: 'Radicar una PQRSF' }).click();
  await expect(page).toHaveURL(/pqrsf$/u);
  await expect(chat).toBeHidden();
});
