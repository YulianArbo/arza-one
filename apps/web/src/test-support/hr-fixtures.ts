import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { json } from './fake-api';

// Apoyo de las pruebas de Talento humano (B52): abrir una pestaña de la ficha y buscar a la persona
// en un formulario.

export async function openRecordTab(name: string): Promise<void> {
  // El nombre puede seguir con lo que falta: «Documentos (faltan 3)».
  await userEvent.click(await screen.findByRole('tab', { name: (tab) => tab.startsWith(name) }));
}

/** Abre la fila cerrada que contiene ese texto: ahí están sus datos y sus acciones. */
export async function openRow(text: string): Promise<void> {
  const row = await screen.findByRole('button', {
    expanded: false,
    name: (name) => name.includes(text),
  });
  await userEvent.click(row);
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
