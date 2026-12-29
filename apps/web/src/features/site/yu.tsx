import type { JSX } from 'react';

// YU, el avatar de ARZA ONE, en plano (vitrina «Retícula viva», 12/2026): cuadro azul noche, la
// franja del logotipo, dos ojos y una sonrisa. Parpadea y mira hacia el cursor (site-motion.tsx).

/** Decorativo: el texto o el botón que lo acompaña dice lo que hace falta. */
export function Yu(props: { readonly size: 34 | 40 }): JSX.Element {
  return (
    <svg
      viewBox="0 0 40 40"
      width={props.size}
      height={props.size}
      aria-hidden="true"
      className="site-yu"
    >
      <rect x="1" y="1" width="38" height="38" rx="10" fill="var(--site-navy)" />
      <path d="M27 6h6l-9 13h-6z" fill="var(--site-blue)" />
      <g className="site-yu-eyes" fill="#ffffff">
        <rect x="11" y="14" width="5" height="10" rx="2.5" />
        <rect x="24" y="14" width="5" height="10" rx="2.5" />
      </g>
      <path
        d="M14 29.5q6 4 12 0"
        stroke="#c9d8ec"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
