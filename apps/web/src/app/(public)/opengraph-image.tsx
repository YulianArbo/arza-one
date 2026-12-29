import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';
import type { JSX } from 'react';

import { BRAND_LOGO_PATHS } from '../../components/brand-logo';
import { COMPANY } from '../../features/site/site-content';

// Tarjeta al compartir un enlace de la vitrina (Open Graph, 12/2026): 1200 × 630, fondo azul noche
// con la franja de la marca, el logotipo oficial y el lema de la portada en Montserrat. Se genera al compilar.

export const alt = 'ARZA ONE: cotice, contrate y firme sin imprimir una hoja';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Colores del tema de la vitrina (site.css) y del logotipo.
const NAVY = '#0B2545';
const PRIMARY = '#005afe';
const ACCENT = '#7fb2ff';
const MUTED = '#AFC3DE';

function montserrat(weight: 600 | 700): Promise<Buffer> {
  const file = `montserrat-latin-${String(weight)}-normal.woff`;
  return readFile(join(process.cwd(), 'node_modules/@fontsource/montserrat/files', file));
}

function Logo(): JSX.Element {
  return (
    <svg viewBox="0 52 1232 196" width={560} height={89}>
      <g transform="scale(0.5859375)">
        <g transform="translate(41,0)">
          <path d={BRAND_LOGO_PATHS.stripe} fill={PRIMARY} />
          <path d={BRAND_LOGO_PATHS.notch} fill="#ffffff" />
          <rect x="300" y="96" width="62" height="320" fill="#ffffff" />
        </g>
      </g>
      <path d={BRAND_LOGO_PATHS.arza} fill="#ffffff" />
      <path d={BRAND_LOGO_PATHS.one} fill={ACCENT} />
    </svg>
  );
}

function Stripe(): JSX.Element {
  return (
    <svg
      viewBox="0 0 800 900"
      width={560}
      height={630}
      style={{ position: 'absolute', top: 0, right: 0 }}
    >
      <path d="M430 -40h190L250 940H60z" fill="#134074" />
      <path d="M640 -40h110L380 940H270z" fill={PRIMARY} />
    </svg>
  );
}

export default async function OpenGraphImage(): Promise<ImageResponse> {
  const [semibold, bold] = await Promise.all([montserrat(600), montserrat(700)]);
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: 80,
        background: NAVY,
        color: '#ffffff',
        fontFamily: 'Montserrat',
      }}
    >
      <Stripe />
      <Logo />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1, maxWidth: 820 }}>
          Cotice, contrate y firme sin imprimir una hoja.
        </div>
        <div style={{ fontSize: 30, fontWeight: 600, color: MUTED }}>
          {`Plataforma empresarial de ${COMPANY.legalName} · Colombia`}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: 'Montserrat', data: semibold, weight: 600, style: 'normal' },
        { name: 'Montserrat', data: bold, weight: 700, style: 'normal' },
      ],
    },
  );
}
