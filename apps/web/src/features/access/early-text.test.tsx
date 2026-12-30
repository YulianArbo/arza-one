import { act, fireEvent, screen } from '@testing-library/react';
import { useState, type JSX } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';

import { CurrentPasswordField } from './current-password-field';
import { EmailField } from './email-field';

function Fields(): JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <>
      <EmailField value={email} onChange={setEmail} showMissing autoComplete="username" />
      <CurrentPasswordField
        id="contrasena"
        label="Contraseña"
        value={password}
        onChange={setPassword}
        missingMessage="Escriba su contraseña."
      />
    </>
  );
}

function fieldOf(label: string): HTMLInputElement {
  return screen.getByLabelText(label);
}

it('conserva el correo y la contraseña escritos antes de que la página cargue', async () => {
  const page = document.createElement('div');
  document.body.append(page);
  page.innerHTML = renderToString(<Fields />);
  fieldOf('Correo electrónico').value = 'ana@demo-uno.test';
  fieldOf('Contraseña').value = 'una frase propia';
  const root = await act(async () => Promise.resolve(hydrateRoot(page, <Fields />)));

  expect(screen.queryByText('Escriba su correo.')).toBeNull();
  expect(screen.queryByText('Escriba su contraseña.')).toBeNull();
  fireEvent.change(fieldOf('Correo electrónico'), { target: { value: 'ana.p@demo-uno.test' } });
  expect(fieldOf('Correo electrónico')).toHaveValue('ana.p@demo-uno.test');
  expect(fieldOf('Contraseña')).toHaveValue('una frase propia');

  act(() => {
    root.unmount();
  });
  page.remove();
});
