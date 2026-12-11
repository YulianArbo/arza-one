import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CampaignsSection, CareSection } from './care-sections';

describe('campañas de la vitrina', () => {
  it('sin campañas aprobadas no muestra la sección', () => {
    const { container } = render(<CampaignsSection campaigns={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra una campaña aprobada con su destino', () => {
    render(
      <CampaignsSection
        campaigns={[
          {
            kind: 'Evento',
            title: 'Demostración en vivo',
            text: 'Texto de prueba.',
            href: '/#cotizar',
            action: 'Inscribirse',
          },
        ]}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Demostración en vivo' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Inscribirse' })).toHaveAttribute('href', '/#cotizar');
  });
});

describe('centro de atención de la vitrina', () => {
  it('separa radicar de consultar y lleva a las páginas vigentes', () => {
    render(<CareSection />);
    const pqrsf = document.getElementById('pqrsf');
    expect(pqrsf).not.toBeNull();
    const card = within(pqrsf ?? document.body);
    expect(card.getByRole('link', { name: 'Radicar una PQRSF' })).toHaveAttribute('href', '/pqrsf');
    expect(card.getByRole('link', { name: 'Consultar una PQRSF' })).toHaveAttribute(
      'href',
      '/pqrsf/consulta',
    );
    expect(screen.getByRole('link', { name: 'Consultar una solicitud de datos' })).toHaveAttribute(
      'href',
      '/derechos-del-titular/consulta',
    );
    expect(screen.getByRole('link', { name: 'Verificar un documento' })).toHaveAttribute(
      'href',
      '/verificar',
    );
  });
});
