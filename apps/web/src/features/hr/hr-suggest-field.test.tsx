import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { chooseOption } from '../../test-support/choose-option';
import { json } from '../../test-support/fake-api';
import { openRecordTab } from '../../test-support/hr-fixtures';
import { LOCATION_ROUTES } from '../../test-support/party-fixtures';
import { EMPLOYEE_ID } from './hr-fixtures';
import { HR, saved, serve, STUDY } from './record-fixtures';

// Campos con sugerencias de la ficha: se elige de la lista oficial o se escribe otra.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const suggestions = (name: string) => () =>
  json({ sources: [{ name: 'Fuente', date: '2025-12-31', license: null }], data: [name] });

async function openForm(button: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: button }));
  return screen.findByRole('dialog');
}

const save = (dialog: HTMLElement, noun: string) =>
  userEvent.click(within(dialog).getByRole('button', { name: `Guardar ${noun}` }));

it('el lugar de expedición queda con su departamento', async () => {
  const sent = serve(HR, {}, LOCATION_ROUTES);
  const dialog = await openForm('Editar datos personales');
  await chooseOption(dialog, 'Lugar de expedición del documento', 'Soledad, Atlántico');
  await save(dialog, 'datos personales');
  await vi.waitFor(() => {
    expect(saved(sent)?.body).toMatchObject({
      change: { data: { id_issued_at: 'Soledad, Atlántico' } },
    });
  });
});

it('la institución se elige de la lista y el título se puede escribir', async () => {
  const school = 'COLEGIO FICTICIO (Soacha, Cundinamarca)';
  const sent = serve(
    HR,
    { studies: { section: 'studies', version: 2, data: [STUDY] } },
    {
      'GET /v1/reference-lists/institutions': suggestions(school),
      'GET /v1/reference-lists/programs': suggestions('OTRO PROGRAMA'),
    },
  );
  await openRecordTab('Estudios y cursos');
  const dialog = await openForm('Agregar estudio');
  const form = within(dialog);
  await userEvent.selectOptions(form.getByLabelText('Nivel'), 'secondary');
  await userEvent.type(form.getByLabelText('Título o nombre del curso'), 'Título propio');
  await userEvent.type(form.getByLabelText('Institución'), 'ficticio');
  await userEvent.click(await form.findByRole('option', { name: school }));
  await userEvent.type(form.getByLabelText('Fecha de grado o de terminación'), '2016-11-07');
  await save(dialog, 'estudio');
  await vi.waitFor(() => {
    expect(saved(sent)?.body).toMatchObject({
      change: { data: [{}, { title: 'Título propio', institution: school }] },
    });
  });
});

it('sugiere el cargo de la experiencia y las relaciones corrientes', async () => {
  serve(
    HR,
    {
      experience: { section: 'experience', version: 1, data: [], total_months: 0 },
      references: { section: 'references', version: 1, data: { references: [], background: [] } },
    },
    { 'GET /v1/reference-lists/occupations': suggestions('Auxiliar contable') },
  );
  await openRecordTab('Experiencia');
  const job = await openForm('Agregar experiencia');
  await chooseOption(job, 'Cargo', 'Auxiliar contable');
  expect(within(job).getByLabelText('Cargo')).toHaveValue('Auxiliar contable');
  await userEvent.keyboard('{Escape}');
  await openRecordTab('Referencias');
  const reference = await openForm('Agregar referencia');
  await chooseOption(reference, 'Relación con el colaborador', 'Jefe inmediato');
  expect(within(reference).getByLabelText('Relación con el colaborador')).toHaveValue(
    'Jefe inmediato',
  );
});
