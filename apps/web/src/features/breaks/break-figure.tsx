import type { BREAK_MOVEMENTS, BREAK_POSTURES } from '@arza/contracts';
import type { CSSProperties, JSX } from 'react';

// Figura que muestra cada movimiento (B53): dibujo propio, hecho con trazos. Es un apoyo visual:
// el paso siempre va escrito al lado, por eso no se anuncia al lector de pantalla.

type Movement = keyof typeof BREAK_MOVEMENTS;
type Range = readonly [from: number, to: number];

interface Pose {
  readonly eyes?: Range;
  readonly head?: Range;
  readonly shoulders?: Range;
  readonly torso?: Range;
  readonly arm?: Range;
  readonly forearm?: Range;
}

const POSES: Readonly<Record<Movement, Pose>> = {
  calm: {},
  far: { eyes: [3, 5] },
  eyes: { eyes: [-4, 4] },
  neck: { head: [-16, 16] },
  shoulders: { shoulders: [3, -9] },
  open: { arm: [12, 82], forearm: [0, 8] },
  hands: { arm: [62, 74], forearm: [70, 95] },
  up: { arm: [150, 172], forearm: [8, 2] },
  lean: { torso: [-11, 11], arm: [60, 72], forearm: [95, 95] },
};

/** Giro de una articulación alrededor de su punto. */
function turn(range: Range | undefined, origin: string): CSSProperties {
  const [from, to] = range ?? [0, 0];
  return {
    transformOrigin: origin,
    '--from': `${String(from)}deg`,
    '--to': `${String(to)}deg`,
  } as CSSProperties;
}

function shift(axis: 'x' | 'y', range: Range | undefined): CSSProperties {
  const [from, to] = range ?? [0, 0];
  return { [`--from-${axis}`]: `${String(from)}px`, [`--to-${axis}`]: `${String(to)}px` };
}

/** El brazo se dibuja hacia abajo; un ángulo positivo lo abre hacia afuera. */
function outward([from, to]: Range = [0, 0]): Range {
  return [-from, -to];
}

function Arm({ pose }: { readonly pose: Pose }): JSX.Element {
  return (
    <g className="figure-joint" style={turn(outward(pose.arm), '0 0')}>
      <path className="figure-body" d="M0 0V44" />
      <g className="figure-joint" style={turn(outward(pose.forearm), '0 44px')}>
        <path className="figure-skin" d="M0 44V80" />
        <circle className="figure-hand" cx="0" cy="84" r="8.5" />
      </g>
    </g>
  );
}

function Head({ pose, resting }: { readonly pose: Pose; readonly resting: boolean }): JSX.Element {
  return (
    <g className="figure-joint" style={turn(pose.head, '110px 78px')}>
      <circle className="figure-hand" cx="110" cy="46" r="27" />
      <path
        className="figure-hair"
        d="M83 47C80 14 140 14 137 47C134 34 122 30 110 30S86 34 83 47Z"
      />
      <g className="figure-face figure-shift" style={shift('x', pose.eyes)} strokeWidth="6">
        <path
          d={resting ? 'M98 49H104M116 49H122' : 'M101 49V49.1M119 49V49.1'}
          strokeWidth={resting ? 2.6 : 6}
        />
      </g>
      <path className="figure-face" d="M103 60Q110 65 117 60" strokeWidth="2.6" />
    </g>
  );
}

function Legs(): JSX.Element {
  return (
    <>
      <path className="figure-body" d="M97 188V270M123 188V270" />
      <path className="figure-skin" d="M90 276H100M120 276H130" strokeWidth="14" />
    </>
  );
}

function Torso({ pose, sitting }: { readonly pose: Pose; readonly sitting: boolean }): JSX.Element {
  return (
    <g className="figure-shift" style={shift('y', pose.shoulders)}>
      <path className="figure-skin" d="M110 70V86" strokeWidth="16" />
      <rect
        className="figure-torso"
        x="82"
        y="84"
        width="56"
        height={sitting ? 120 : 108}
        rx="20"
      />
      <g transform="translate(139 98)">
        <Arm pose={pose} />
      </g>
      <g transform="translate(81 98) scale(-1 1)">
        <Arm pose={pose} />
      </g>
    </g>
  );
}

export function BreakFigure(props: {
  readonly movement: Movement;
  readonly posture: keyof typeof BREAK_POSTURES;
  readonly moving?: boolean;
  readonly className?: string;
}): JSX.Element {
  const { movement, posture, moving = false, className = '' } = props;
  const pose = POSES[movement];
  const sitting = posture === 'sitting';
  return (
    <svg
      className={`arza-figure ${className}`}
      data-moving={moving}
      viewBox={`0 0 220 ${sitting ? '200' : '290'}`}
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="19"
    >
      {sitting ? null : <Legs />}
      <g className="figure-joint" style={turn(pose.torso, '110px 190px')}>
        <Torso pose={pose} sitting={sitting} />
        <Head pose={pose} resting={movement === 'calm'} />
      </g>
      {sitting ? (
        <rect className="figure-hair" x="14" y="184" width="192" height="16" rx="3" />
      ) : null}
    </svg>
  );
}
