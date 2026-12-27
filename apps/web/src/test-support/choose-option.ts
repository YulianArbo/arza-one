import { within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

/** Elige una opción en una lista con buscador: abre el campo, escribe y hace clic en ella. */
export async function chooseOption(
  container: HTMLElement,
  label: string,
  option: string,
): Promise<void> {
  const field = await within(container).findByLabelText(label);
  await userEvent.clear(field);
  await userEvent.type(field, option);
  await userEvent.click(await within(container).findByRole('option', { name: option }));
}
