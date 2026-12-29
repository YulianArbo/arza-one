import { fireEvent, render, screen, within } from '@testing-library/react';
import { ArrowRight } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { ModuleScope, type ActionLook } from '../lib/module-scope.js';
import { ChangeMark } from './change-mark.js';
import { Dialog, DialogContent, DialogTitle } from './dialog.js';
import { ExpandableList, ExpandableRow } from './expandable-list.js';
import { FactGroups } from './fact-groups.js';
import { PageHeader } from './page-header.js';
import { ProgressPath, ProgressStrips } from './progress-strips.js';

const lookFor = (): ActionLook => ({ icon: ArrowRight, motion: 'go', tone: 'module' });

describe('encabezado del módulo', () => {
  it('deja en el color solo el nombre y la primera frase', () => {
    const { container } = render(
      <ModuleScope module="compras" lookFor={lookFor}>
        <PageHeader
          title="Compras"
          description="Compras de ARZA TECH S.A.S. Colombia. Lo demás va debajo."
          action={<button type="button">Nueva</button>}
        />
      </ModuleScope>,
    );
    const band = container.querySelector('.arza-band');
    expect(band).toHaveTextContent(/^ComprasCompras de ARZA TECH S\.A\.S\. Colombia\.$/u);
    expect(screen.getByText('Lo demás va debajo.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Nueva' })).toBeVisible();
  });

  it('fuera de un módulo no usa la franja', () => {
    const { container } = render(<PageHeader title="Portal" description="Uno. Dos tres." />);
    expect(container.querySelector('.arza-band')).toBeNull();
    expect(screen.getByText('Uno. Dos tres.')).toBeVisible();
  });
});

describe('ventanas', () => {
  it('repiten el módulo porque se dibujan fuera de la página', () => {
    render(
      <ModuleScope module="calidad" lookFor={lookFor}>
        <Dialog open>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Nueva auditoría</DialogTitle>
          </DialogContent>
        </Dialog>
      </ModuleScope>,
    );
    expect(screen.getByRole('dialog')).toHaveAttribute('data-module', 'calidad');
  });
});

describe('franjas de avance', () => {
  it('dicen en texto lo mismo que muestran', () => {
    const { container } = render(
      <ProgressStrips label="1 de 3 documentos" strips={['done', 'review', 'empty']} />,
    );
    expect(screen.getByRole('img', { name: '1 de 3 documentos' })).toBeVisible();
    expect(container.querySelectorAll('[data-strip]')).toHaveLength(3);
  });

  it('el camino nombra el paso que sigue, el último y la salida del camino', () => {
    const steps = ['Borrador', 'En revisión', 'Aprobada'];
    const { rerender } = render(<ProgressPath steps={steps} status="Borrador" current={0} />);
    expect(screen.getByRole('img', { name: 'Paso 1 de 3: Borrador' })).toBeVisible();
    expect(screen.getByText('Sigue: En revisión')).toBeVisible();
    rerender(<ProgressPath steps={steps} status="Aprobada" current={2} />);
    expect(screen.getByText('Es el último paso')).toBeVisible();
    rerender(<ProgressPath steps={steps} status="Rechazada" current={null} />);
    expect(screen.getByText('Fuera del camino normal')).toBeVisible();
  });
});

describe('filas que se abren', () => {
  it('muestran el detalle de una sola a la vez', () => {
    render(
      <ExpandableList label="Solicitudes" initialOpen="1">
        <ExpandableRow id="1" code="SC-1" title="Papelería" detail="Hoy" status="Enviada">
          Detalle uno
        </ExpandableRow>
        <ExpandableRow id="2" title="Equipos">
          Detalle dos
        </ExpandableRow>
      </ExpandableList>,
    );
    const list = within(screen.getByRole('list', { name: 'Solicitudes' }));
    const first = list.getByRole('button', { name: 'SC-1 Papelería Hoy Enviada' });
    const second = list.getByRole('button', { name: 'Equipos' });
    expect(first).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(second);
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Detalle uno')).toBeNull();
    expect(screen.getByText('Detalle dos')).toHaveAttribute(
      'id',
      second.getAttribute('aria-controls'),
    );
    fireEvent.click(second);
    expect(screen.queryByText('Detalle dos')).toBeNull();
  });
});

describe('datos y cambios', () => {
  it('lo vacío dice «Sin registrar» y el cero se conserva', () => {
    render(
      <FactGroups
        groups={[
          {
            title: 'Contacto',
            facts: [
              { label: 'Correo', value: '' },
              { label: 'Hijos', value: 0 },
            ],
          },
        ]}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Contacto' })).toBeVisible();
    expect(screen.getAllByText('Sin registrar')).toHaveLength(1);
    expect(screen.getByText('0')).toBeVisible();
  });

  it('marca el dato solo cuando cambia', () => {
    const { container, rerender } = render(<ChangeMark value="a">Estado</ChangeMark>);
    rerender(<ChangeMark value="a">Estado</ChangeMark>);
    expect(container.querySelector('.arza-change-mark')).toBeNull();
    rerender(<ChangeMark value="b">Estado</ChangeMark>);
    expect(container.querySelector('.arza-change-mark')).not.toBeNull();
  });
});
