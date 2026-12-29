import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState, type JSX } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { chooseOption } from '../../test-support/choose-option';
import { renderWithApi } from '../../test-support/fake-api';
import { SALES, serveParties } from '../../test-support/party-fixtures';
import { EMPTY_LOCATION, LocationFields } from './location-fields';

// Banco de ubicaciones: departamento, municipio, localidad, barrio y vereda.

const NEIGHBORHOODS = '/v1/locations/municipalities/08001/neighborhoods';

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(initial = EMPTY_LOCATION, routes = {}): () => typeof EMPTY_LOCATION {
  let current = initial;
  function Host(): JSX.Element {
    const [values, setValues] = useState(initial);
    current = values;
    return <LocationFields idPrefix="lugar" values={values} onChange={setValues} />;
  }
  serveParties(SALES, routes);
  renderWithApi(<Host />);
  return () => current;
}

it('al cambiar de localidad se borra el barrio, y la lista solo trae los de esa localidad', async () => {
  const current = show();
  expect(screen.getByLabelText('Municipio')).toBeDisabled();
  await chooseOption(document.body, 'Departamento', 'Atlántico');
  await chooseOption(document.body, 'Municipio', 'Barranquilla');
  await chooseOption(document.body, 'Barrio', 'Carrizal');
  expect(current()).toMatchObject({ zone: 'Metropolitana', neighborhood: 'Carrizal' });
  await chooseOption(document.body, 'Localidad', 'Riomar');
  expect(current()).toMatchObject({ zone: 'Riomar', neighborhood: '' });
  await userEvent.click(screen.getByLabelText('Barrio'));
  expect(screen.getAllByRole('option').map((item) => item.textContent)).toEqual(['Villa Santos']);
});

it('en un municipio sin lista se escribe el barrio, o la vereda en su lugar', async () => {
  const current = show();
  await chooseOption(document.body, 'Departamento', 'Antioquia');
  await chooseOption(document.body, 'Municipio', 'Abejorral');
  await waitFor(() => {
    expect(screen.getByLabelText('Barrio')).toBeEnabled();
  });
  await userEvent.type(screen.getByLabelText('Barrio'), 'Centro');
  expect(current().neighborhood).toBe('Centro');
  await userEvent.type(screen.getByLabelText('Vereda'), 'El Guaico');
  expect(current()).toMatchObject({ ruralArea: 'El Guaico', neighborhood: '' });
});

it('mientras cargan los barrios no se puede escribir, y luego aparece la lista', async () => {
  let arrive = (): void => undefined;
  const body = new ReadableStream({
    start(stream) {
      arrive = () => {
        const list = { source: 'Alcaldía', source_date: '2021-12-30', division: 'Localidad' };
        const zones = [{ name: 'Riomar', neighborhoods: ['Villa Santos'] }];
        stream.enqueue(new TextEncoder().encode(JSON.stringify({ data: { ...list, zones } })));
        stream.close();
      };
    },
  });
  show(EMPTY_LOCATION, { [`GET ${NEIGHBORHOODS}`]: () => new Response(body) });
  await chooseOption(document.body, 'Departamento', 'Atlántico');
  await chooseOption(document.body, 'Municipio', 'Barranquilla');
  expect(await screen.findByLabelText('Barrio')).toBeDisabled();
  arrive();
  expect(await screen.findByRole('combobox', { name: 'Barrio' })).toBeEnabled();
});

it('conserva la ciudad escrita antes y permite una dirección fuera de Colombia', async () => {
  const current = show({ ...EMPTY_LOCATION, city: 'Cali' });
  expect(screen.getByText(/Ciudad registrada: Cali/u)).toBeVisible();
  await chooseOption(document.body, 'Departamento', 'Fuera de Colombia');
  await userEvent.type(screen.getByLabelText('Ciudad y país'), 'Quito, Ecuador');
  expect(current()).toMatchObject({ city: 'Quito, Ecuador', municipalityCode: '' });
});
