import { act, fireEvent, render, screen } from '@testing-library/react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ModuleScope, type ActionLook } from '../lib/module-scope.js';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogTitle,
} from './alert-dialog.js';
import { Button } from './button.js';

function lookFor(label: string): ActionLook {
  if (label.startsWith('Eliminar')) return { icon: Trash2, motion: 'wag', tone: 'reject' };
  if (label.startsWith('Crear')) return { icon: Plus, motion: 'plus', tone: 'module' };
  return { icon: ArrowRight, motion: 'go', tone: 'module' };
}

function renderInModule(children: ReactNode): ReturnType<typeof render> {
  return render(
    <ModuleScope module="finanzas" lookFor={lookFor}>
      {children}
    </ModuleScope>,
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe('botón dentro de un módulo', () => {
  it('toma ícono, movimiento y color de su texto, sin cambiar su nombre', () => {
    renderInModule(<Button variant="outline">Eliminar registro</Button>);
    const button = screen.getByRole('button', { name: 'Eliminar registro' });
    expect(button).toHaveAttribute('data-motion', 'wag');
    expect(button).toHaveClass('arza-tone-reject');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('respeta el ícono propio y no agrega otro', () => {
    renderInModule(
      <Button>
        <Trash2 aria-hidden="true" />
        Crear registro
      </Button>,
    );
    expect(screen.getByRole('button').querySelectorAll('svg')).toHaveLength(1);
  });

  it('un botón de solo ícono usa su nombre accesible', () => {
    renderInModule(
      <Button size="icon" aria-label="Eliminar fila">
        <Trash2 aria-hidden="true" />
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveClass('arza-tone-reject');
  });
});

describe('enlaces con apariencia de botón', () => {
  it('un enlace con apariencia de botón también lleva ícono; el de texto no', () => {
    renderInModule(
      <>
        <Button asChild>
          <a href="/app/nuevo">Crear contrato</a>
        </Button>
        <Button asChild variant="link">
          <a href="/app/ver">Crear otro</a>
        </Button>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Crear contrato' }).querySelector('svg')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Crear otro' }).querySelector('svg')).toBeNull();
  });
});

describe('estados del botón', () => {
  it('mientras trabaja no se puede repetir y conserva el ícono de su acción', () => {
    const onClick = vi.fn();
    renderInModule(
      <Button pending action="Crear registro" onClick={onClick}>
        Creando…
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Creando…' });
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('data-status', 'busy');
    expect(button).toHaveAttribute('data-motion', 'plus');
    expect(button.querySelector('svg')).toBeInTheDocument();
  });

  it('muestra el visto bueno un momento al terminar', () => {
    vi.useFakeTimers();
    renderInModule(<Button done>Crear registro</Button>);
    const button = screen.getByRole('button', { name: 'Crear registro' });
    expect(button).toHaveAttribute('data-status', 'done');
    expect(button.querySelectorAll('svg')).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(button).not.toHaveAttribute('data-status');
  });
});

describe('fallo y espera del botón', () => {
  it('distingue el fallo y la espera de la página', () => {
    renderInModule(
      <>
        <Button failed>Crear registro</Button>
        <Button waking disabled>
          Crear otro
        </Button>
      </>,
    );
    const [failed, waking] = screen.getAllByRole('button');
    expect(failed).toHaveAttribute('data-status', 'failed');
    expect(failed).toBeEnabled();
    expect(waking).toHaveAttribute('data-status', 'waking');
    expect(waking).toBeDisabled();
  });
});

/** jsdom no trae PointerEvent completo: se arma con lo que lee ModuleScope. */
function pointer(target: Element, type: string, pointerType: string): void {
  const event = new MouseEvent(type, { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(target, event);
}

describe('movimiento', () => {
  it('al tocar corre una vez y termina solo; con cursor solo se mueve el ícono', () => {
    vi.useFakeTimers();
    renderInModule(<Button>Crear registro</Button>);
    const button = screen.getByRole('button');
    pointer(button, 'pointerover', 'mouse');
    expect(button).toHaveAttribute('data-play');
    expect(button).not.toHaveAttribute('data-run');
    expect(button.querySelector('svg > *')).toHaveAttribute('pathLength', '1');
    vi.advanceTimersByTime(900);
    expect(button).not.toHaveAttribute('data-play');
    pointer(button, 'pointerdown', 'touch');
    expect(button).toHaveAttribute('data-run');
    vi.advanceTimersByTime(900);
    expect(button).not.toHaveAttribute('data-run');
  });

  it('deja de escuchar al salir de la plataforma', () => {
    const { unmount } = renderInModule(<Button>Crear registro</Button>);
    const remove = vi.spyOn(document, 'removeEventListener');
    unmount();
    expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function));
  });
});

describe('ventana de confirmación', () => {
  const dialog = (label: string): ReactNode => (
    <AlertDialog open>
      <AlertDialogContent aria-describedby={undefined}>
        <AlertDialogTitle>Confirme</AlertDialogTitle>
        <AlertDialogAction>{label}</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );

  it('repite el módulo y toma el color del verbo', () => {
    renderInModule(dialog('Crear registro'));
    expect(screen.getByRole('alertdialog')).toHaveAttribute('data-module', 'finanzas');
    expect(screen.getByRole('button')).toHaveClass('bg-action');
  });

  it('sin módulo sigue en rojo, como en la vitrina', () => {
    render(dialog('Crear registro'));
    expect(screen.getByRole('alertdialog')).not.toHaveAttribute('data-module');
    expect(screen.getByRole('button')).toHaveClass('bg-destructive');
  });
});

describe('botón fuera de un módulo (vitrina pública)', () => {
  it('no recibe ícono, movimiento, estado ni marcas nuevas', () => {
    render(
      <Button pending disabled action="Crear">
        Consultar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Consultar' });
    expect(button.getAttributeNames().sort()).toEqual(['class', 'disabled']);
    expect(button.innerHTML).toBe('Consultar');
  });
});
