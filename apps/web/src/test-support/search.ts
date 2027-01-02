import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

/** Escribe en el buscador de un listado y pulsa «Buscar»: antes de eso no muestra registros. */
export async function searchList(label: string, text: string): Promise<void> {
  const field = await screen.findByLabelText(label);
  await userEvent.clear(field);
  await userEvent.type(field, text);
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
}
