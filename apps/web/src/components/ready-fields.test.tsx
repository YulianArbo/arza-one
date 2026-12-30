import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';

import { ReadyFields } from './ready-fields';

const form = (
  <ReadyFields>
    <input aria-label="Correo" />
  </ReadyFields>
);

it('los campos llegan inactivos en la página y se activan cuando carga su lógica', () => {
  const page = document.createElement('div');
  page.innerHTML = renderToString(form);
  expect(page.querySelector('fieldset')).toBeDisabled();
  render(form);
  expect(screen.getByLabelText('Correo')).toBeEnabled();
});
