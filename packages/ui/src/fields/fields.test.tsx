import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState, type JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { FormField } from './form-field.js';
import { SearchSelectField } from './search-select-field.js';
import { SelectField } from './select-field.js';
import { TextareaField } from './textarea-field.js';

const OPTIONS = [
  { value: 'activo', label: 'Activo' },
  { value: 'inactivo', label: 'Inactivo' },
];

describe('campo de texto con etiqueta (16.6)', () => {
  it('asocia la etiqueta, la ayuda y el error al campo', () => {
    render(
      <FormField id="correo" label="Correo" hint="El de la empresa" error="Falta el correo" />,
    );
    const input = screen.getByLabelText('Correo');
    expect(input).toHaveAccessibleDescription('El de la empresa Falta el correo');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('sin ayuda ni error no describe ni marca el campo', () => {
    render(<FormField id="nombre" label="Nombre" error={null} />);
    const input = screen.getByLabelText('Nombre');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(input).not.toHaveAttribute('aria-invalid');
  });
});

describe('texto largo con etiqueta (16.6)', () => {
  it('asocia la etiqueta, la ayuda y el error al campo', () => {
    render(<TextareaField id="nota" label="Nota" hint="Opcional" error="Muy corta" />);
    const textarea = screen.getByLabelText('Nota');
    expect(textarea).toHaveAccessibleDescription('Opcional Muy corta');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
  });

  it('sin ayuda ni error no describe ni marca el campo', () => {
    render(<TextareaField id="necesidad" label="Necesidad" />);
    const textarea = screen.getByLabelText('Necesidad');
    expect(textarea).not.toHaveAttribute('aria-describedby');
    expect(textarea).not.toHaveAttribute('aria-invalid');
  });
});

describe('lista desplegable con etiqueta (16.6)', () => {
  it('muestra las opciones y deja elegir una', async () => {
    render(<SelectField id="estado" label="Estado" options={OPTIONS} defaultValue="activo" />);
    const select = screen.getByLabelText('Estado');
    await userEvent.selectOptions(select, 'inactivo');
    expect(select).toHaveValue('inactivo');
    expect(select).not.toHaveAttribute('aria-describedby');
  });

  it('anuncia la ayuda y el error', () => {
    render(
      <SelectField
        id="sede"
        label="Sede"
        options={OPTIONS}
        hint="Donde trabaja"
        error="Elija una"
      />,
    );
    const select = screen.getByLabelText('Sede');
    expect(select).toHaveAccessibleDescription('Donde trabaja Elija una');
    expect(select).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('campos obligatorios y globo de ayuda', () => {
  it('marca el obligatorio y deja sin marca el opcional y el filtro', () => {
    render(
      <>
        <FormField id="a" label="Nombre" />
        <FormField id="b" label="Correo (opcional)" />
        <FormField id="c" label="Buscar" required={false} />
      </>,
    );
    expect(screen.getByLabelText('Nombre')).toBeRequired();
    expect(screen.getByText('Nombre')).toHaveAttribute('data-required');
    expect(screen.getByLabelText('Correo (opcional)')).not.toBeRequired();
    expect(screen.getByLabelText('Buscar')).not.toBeRequired();
  });

  it('el globo explica qué escribir', async () => {
    render(<FormField id="nit" label="NIT" help="Lo encuentra en el RUT." />);
    await userEvent.click(screen.getByRole('button', { name: 'Ayuda', description: /NIT/u }));
    expect(screen.getByText('Lo encuentra en el RUT.')).toBeVisible();
  });
});

const CITIES = [
  { value: '11001', label: 'Bogotá, D. C.' },
  { value: '08001', label: 'Barranquilla' },
  { value: '68081', label: 'Barrancabermeja' },
];

function City({ allowText }: { readonly allowText?: boolean }): JSX.Element {
  const [value, setValue] = useState('');
  return (
    <>
      <SearchSelectField
        id="ciudad"
        label="Municipio"
        options={CITIES}
        value={value}
        onValueChange={setValue}
        allowText={allowText}
      />
      <output>{value}</output>
    </>
  );
}

describe('lista con buscador', () => {
  it('encuentra sin tildes y elige con el teclado', async () => {
    render(<City />);
    const input = screen.getByRole('combobox', { name: 'Municipio' });
    await userEvent.type(input, 'bogota');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await userEvent.keyboard('{Enter}');
    expect(input).toHaveValue('Bogotá, D. C.');
    expect(screen.getByRole('status')).toHaveTextContent('11001');
  });

  it('elige con el mouse y descarta lo que no está en la lista', async () => {
    render(<City />);
    const input = screen.getByRole('combobox', { name: 'Municipio' });
    await userEvent.type(input, 'barran');
    await userEvent.click(screen.getByRole('option', { name: 'Barranquilla' }));
    expect(screen.getByRole('status')).toHaveTextContent('08001');
    await userEvent.type(input, 'zzz');
    expect(screen.getByText('No está en la lista.')).toBeVisible();
    await userEvent.tab();
    expect(input).toHaveValue('Barranquilla');
  });

  it('guarda el texto escrito cuando se permite', async () => {
    render(<City allowText />);
    await userEvent.type(screen.getByRole('combobox', { name: 'Municipio' }), 'Villa Nueva');
    expect(screen.getByText('Si no aparece en la lista, queda como lo escriba.')).toBeVisible();
    await userEvent.tab();
    expect(screen.getByRole('status')).toHaveTextContent('Villa Nueva');
    expect(screen.getByRole('combobox')).toHaveValue('Villa Nueva');
  });
});
