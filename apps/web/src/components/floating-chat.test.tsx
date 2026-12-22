import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState, type JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { FloatingChat } from './floating-chat';

// Ventana flotante que la persona acomoda (12/2026): con el cursor, con el teclado o por esquinas.

function Example(): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <FloatingChat
      title="Ayuda"
      description="Prueba"
      labels={{ open: 'Abrir', close: 'Cerrar el chat' }}
      open={open}
      onOpenChange={setOpen}
    >
      Contenido
    </FloatingChat>
  );
}

function drag(element: Element, x: number, y: number): void {
  fireEvent.pointerDown(element, { button: 0, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { clientX: x, clientY: y });
  fireEvent.pointerUp(window);
}

describe('ventana flotante', () => {
  it('se arrastra a donde quiera sin abrirse, y un clic normal la abre', async () => {
    render(<Example />);
    const button = screen.getByRole('button', { name: 'Abrir' });
    drag(button, 200, 150);
    fireEvent.click(button);
    expect(button).toHaveStyle({ left: '200px', top: '150px' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Ayuda' });
    expect(dialog).toBeVisible();
    expect([dialog.style.left, dialog.style.top]).toEqual(['1rem', '5.5rem']);
  });

  it('nunca queda fuera de la pantalla, tampoco al achicar la ventana', () => {
    render(<Example />);
    const button = screen.getByRole('button', { name: 'Abrir' });
    drag(button, 9000, 9000);
    expect(button).toHaveStyle({ left: `${String(window.innerWidth - 8)}px` });
    const width = window.innerWidth;
    window.innerWidth = 400;
    fireEvent(window, new Event('resize'));
    expect(button).toHaveStyle({ left: '392px' });
    window.innerWidth = width;
  });
});

describe('ventana flotante sin arrastrar', () => {
  it('se mueve con las flechas y de esquina en esquina, sin arrastrar', async () => {
    render(<Example />);
    const button = screen.getByRole('button', { name: 'Abrir' });
    fireEvent.keyDown(button, { key: 'ArrowRight' });
    expect(button).toHaveStyle({ left: '32px', top: '8px' });
    await userEvent.click(button);
    const corner = screen.getByRole('button', { name: 'Mover a otra esquina' });
    const right = `${String(window.innerWidth - 8)}px`;
    const bottom = `${String(window.innerHeight - 8)}px`;
    for (const place of [
      { left: right, top: '8px' },
      { left: right, top: bottom },
      { left: '8px', top: bottom },
      { left: '8px', top: '8px' },
    ]) {
      await userEvent.click(corner);
      expect(button).toHaveStyle(place);
    }
  });
});
