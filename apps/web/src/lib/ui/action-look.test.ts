import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarPlus,
  Check,
  Link2,
  Megaphone,
  Pause,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { lookForAction } from './action-look';

describe('apariencia de una acción según su texto (28/12/2026)', () => {
  it.each([
    ['Aprobar solicitud', Check, 'draw', 'approve'],
    ['  ELIMINAR fila', Trash2, 'wag', 'reject'],
    ['Cargar soporte', Upload, 'up', 'module'],
    ['Citar a descargos', CalendarPlus, 'draw', 'module'],
    ['Vincular documento', Link2, 'draw', 'module'],
    ['Vincular colaborador', Check, 'draw', 'module'],
    ['Suspender', Pause, 'drop', 'reject'],
    ['Cancelar la eliminación', Undo2, 'back', 'module'],
    ['Subir campo', ArrowUp, 'up', 'module'],
    ['Bajar campo', ArrowDown, 'down', 'module'],
  ])('«%s»', (label, icon, motion, tone) => {
    expect(lookForAction(label)).toEqual({ icon, motion, tone });
  });

  it('en «Sí, …» manda el verbo que sigue', () => {
    expect(lookForAction('Sí, eliminar el rol').tone).toBe('reject');
    expect(lookForAction('Sí, aprobar').tone).toBe('approve');
    expect(lookForAction('Sí, publicar').icon).toBe(Megaphone);
    expect(lookForAction('Sí, es correcto').icon).toBe(Check);
  });

  it('un verbo desconocido avanza con el color del módulo', () => {
    expect(lookForAction('Zarpar')).toEqual({ icon: ArrowRight, motion: 'go', tone: 'module' });
  });
});
