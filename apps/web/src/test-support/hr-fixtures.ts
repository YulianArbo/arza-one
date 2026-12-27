import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { json } from './fake-api';

// Apoyo de las pruebas de Talento humano (B52): abrir una pestaña de la ficha y buscar a la persona
// en un formulario.

export async function openRecordTab(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('tab', { name }));
}

export function searchRoute(id: string, name = 'Ana Prueba'): Record<string, () => Response> {
  const found = { id, name, position: 'Analista', site: null, document_last4: '0001' };
  return { 'POST /v1/hr/employees/actions/search': () => json({ data: [found] }) };
}

/** Busca a la persona; con un solo resultado queda elegida. */
export async function pickEmployee(container: HTMLElement, label = 'Colaborador'): Promise<void> {
  await userEvent.type(await within(container).findByLabelText(label), 'Ana Prueba');
  await userEvent.click(within(container).getByRole('button', { name: 'Buscar' }));
  await within(container).findByRole('button', { name: 'Cambiar colaborador' });
}
