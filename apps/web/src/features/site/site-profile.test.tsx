import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { CompanyLine, ContactDetails, SocialLinks, whatsappHref } from './site-profile';

// Datos de la empresa en la vitrina (vitrina inmersiva, E4, 12/2026): solo lo registrado se ve.

const PROFILE = {
  legal_name: 'Empresa Ficticia S.A.S.',
  tax_id: '900000000-1',
  address: null,
  phone: '+57 601 000 0000',
  whatsapp: '+57 300 000 0000',
  email: null,
  hours: null,
  social: {
    facebook: null,
    instagram: 'https://www.instagram.com/empresa',
    x: null,
    linkedin: null,
    youtube: null,
    tiktok: null,
  },
};

function serve(): void {
  mockApi({ 'GET /v1/public/profile': () => json(PROFILE) });
}

it('el pie muestra NIT y teléfono, y omite lo que no está registrado', async () => {
  serve();
  renderWithApi(<CompanyLine />);
  expect(await screen.findByText(/NIT 900000000-1/u)).toHaveTextContent(
    'Empresa Ficticia S.A.S. · NIT 900000000-1 · +57 601 000 0000',
  );
});

it('solo enlaza las redes registradas, WhatsApp incluido', async () => {
  serve();
  renderWithApi(<SocialLinks />);
  const list = await screen.findByRole('list', { name: 'Redes sociales' });
  expect(within(list).getAllByRole('link')).toHaveLength(2);
  expect(within(list).getByRole('link', { name: /WhatsApp/u })).toHaveAttribute(
    'href',
    'https://wa.me/573000000000',
  );
});

it('el contacto lista solo los medios registrados, sin horario si no hay', async () => {
  serve();
  renderWithApi(<ContactDetails />);
  expect(await screen.findByRole('link', { name: '+57 601 000 0000' })).toHaveAttribute(
    'href',
    'tel:+576010000000',
  );
  expect(screen.queryByText('Correo')).toBeNull();
  expect(screen.queryByText('Oficina')).toBeNull();
  expect(screen.queryByText(/Atención:/u)).toBeNull();
});

it('el enlace de WhatsApp usa solo los dígitos', () => {
  expect(whatsappHref('+57 (300) 000-0000')).toBe('https://wa.me/573000000000');
});
