import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/** Abre la ventana de exportación con ese botón y descarga el reporte en el formato pedido. */
export async function downloadReport(
  button: string | RegExp = 'Exportar a Excel',
  format = 'Descargar Excel',
): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: button }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: format }));
}
