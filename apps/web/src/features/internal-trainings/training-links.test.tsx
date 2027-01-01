import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json } from '../../test-support/fake-api';
import { myDay } from '../breaks/break-fixtures';
import { MY_SPACE } from '../hr/hr-b36-fixtures';
import { MyTrainings } from '../hr/my-space-records';
import { ProfileForYou } from '../profile/profile-for-you';
import { serveSst, show } from '../sst/sst-test-support';
import { WellbeingAdmin } from '../wellbeing/wellbeing-admin';
import { LOAD_PATH, OWN_PATH } from './training-access';
import { TO_DO } from './training-fixtures';
import { LoadTrainingsLink } from './training-links';

// Los accesos a las capacitaciones (B53): Mi equipo, Mi espacio, Mi perfil y Talento Humano.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/perfil',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  serveSst(
    {
      'GET /v1/hr/me': () => json(MY_SPACE),
      'GET /v1/sst/me/breaks': () => json(myDay()),
      'GET /v1/hr/me/trainings': () => json({ data: [] }),
      'GET /v1/hr/me/internal-trainings': () => json({ data: [TO_DO] }),
      'GET /v1/hr/course-offers': () => json({ data: [] }),
      'GET /v1/hr/course-enrollments': () => json({ data: [] }),
      'GET /v1/hr/internal-trainings': () => json({ data: [] }),
    },
    ['hr.employee.read', 'hr.training.company', 'hr.training.manage', 'sst.incident.report'],
  );
});
afterEach(() => vi.unstubAllGlobals());

function screens() {
  return (
    <>
      <LoadTrainingsLink />
      <MyTrainings />
      <WellbeingAdmin />
    </>
  );
}

it('Mi equipo, Mi espacio y Talento Humano llevan a cada pantalla', async () => {
  show(screens());
  expect(await screen.findByRole('link', { name: 'Ir a Mis capacitaciones' })).toHaveAttribute(
    'href',
    OWN_PATH,
  );
  await vi.waitFor(() => {
    const load = screen.getAllByRole('link', { name: 'Ir a Capacitaciones internas' });
    expect(load.map((link) => link.getAttribute('href'))).toEqual([LOAD_PATH, LOAD_PATH]);
  });
  expect(await screen.findByRole('tab', { name: 'Capacitaciones internas' })).toBeInTheDocument();
});

it('Talento Humano la puede revisar con su dirección directa', async () => {
  show(<WellbeingAdmin initialTab="capacitaciones" />);
  expect(await screen.findByText('Aún no hay capacitaciones publicadas.')).toBeInTheDocument();
});

it('el botón grande de Mi perfil dice cuántas faltan', async () => {
  show(<ProfileForYou />);
  const link = await screen.findByRole('link', { name: /^Mis capacitaciones/u });
  expect(link).toHaveAttribute('href', OWN_PATH);
  expect(await screen.findByText('Tiene 1 por hacer')).toBeInTheDocument();
});
