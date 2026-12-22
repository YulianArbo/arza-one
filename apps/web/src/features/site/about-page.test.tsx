import { fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { renderWithApi } from '../../test-support/fake-api';
import { AboutPage } from './about-page';
import { SiteBlocks } from './site-blocks';

// «Nosotros» y el video de la vitrina (12/2026).

afterEach(() => vi.restoreAllMocks());

it('«Nosotros» cuenta la historia, la misión, la visión y los valores', () => {
  renderWithApi(<AboutPage story={null} />);
  expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
  for (const name of ['Misión', 'Visión', 'Rigor de ingeniería']) {
    expect(screen.getByRole('heading', { name })).toBeVisible();
  }
  expect(screen.getByText(/Las organizaciones rara vez fallan/u)).toBeVisible();
});

it('la historia publicada desde «Sitio web» reemplaza la del diseño', () => {
  renderWithApi(<AboutPage story="Una historia ficticia de prueba." />);
  expect(screen.getByText('Una historia ficticia de prueba.')).toBeVisible();
  expect(screen.queryByText(/Las organizaciones rara vez fallan/u)).toBeNull();
});

it('un artículo muestra el video con su marca y no lo descarga hasta pedirlo', () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  const { container } = renderWithApi(
    <SiteBlocks body={'Antes.\n\n[video:arza-one]\n\n[video:otro]'} />,
  );
  const video = container.querySelector('video');
  expect(video).toHaveAttribute('preload', 'none');
  expect(video).not.toHaveAttribute('controls');
  // Una marca desconocida queda como texto.
  expect(screen.getByText('[video:otro]')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Vea ARZA ONE/u }));
  expect(play).toHaveBeenCalledOnce();
  expect(video).toHaveAttribute('controls');
});

it('si el navegador no puede reproducir, deja los controles', () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new Error('sin soporte'));
  const { container } = renderWithApi(<SiteBlocks body="[video:arza-one]" />);
  fireEvent.click(screen.getByRole('button', { name: /Vea ARZA ONE/u }));
  expect(container.querySelector('video')).toHaveAttribute('controls');
});
