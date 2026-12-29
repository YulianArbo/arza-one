'use client';

import type { PublicAnnouncementListResponse } from '@arza/contracts';
import { useEffect, useState, type JSX } from 'react';

import { usePublicAnnouncements } from '../announcements/public-announcements';
import { cssVars } from './css-vars';
import { GoIcon } from './site-icons';

// Tablero de anuncios de la cinta (vitrina «Retícula viva», 12/2026), como el de un aeropuerto: los
// comunicados vigentes para clientes, que se publican en la plataforma. Sin comunicados, o si no
// llegan, no se muestra.

/** Fichas del tablero: las que caben en un celular de 390 px. */
export const BOARD_CELLS = 30;
const TURN_MS = 4000;

type Announcement = PublicAnnouncementListResponse['data'][number];

interface BoardLine {
  readonly announcement: Announcement;
  readonly text: string;
}

/** Parte un título en renglones que caben en el tablero, sin cortar palabras. */
export function boardLines(title: string): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of title.trim().toUpperCase().split(/\s+/u)) {
    const joined = line === '' ? word : `${line} ${word}`;
    if (joined.length <= BOARD_CELLS) {
      line = joined;
      continue;
    }
    if (line !== '') lines.push(line);
    line = word.slice(0, BOARD_CELLS);
  }
  return line === '' ? lines : [...lines, line];
}

function Flap({ text }: { readonly text: string }): JSX.Element {
  return (
    <div aria-hidden="true" data-testid="tablero" className="site-flap">
      {Array.from(text.padEnd(BOARD_CELLS)).map((letter, index) => (
        <span key={`${text}-${String(index)}`} style={cssVars({ '--k': index })}>
          <i className="not-italic">{letter}</i>
        </span>
      ))}
    </div>
  );
}

function AnnouncementLink(props: { readonly href: string; readonly title: string }): JSX.Element {
  return (
    <a
      href={props.href}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-white underline"
    >
      Ver anuncio<span className="sr-only">: {props.title}</span>
      <GoIcon />
    </a>
  );
}

function Board(props: {
  readonly lines: readonly BoardLine[];
  readonly running: boolean;
}): JSX.Element | null {
  const { lines, running } = props;
  const [turn, setTurn] = useState(0);
  const several = lines.length > 1;
  useEffect(() => {
    if (!running || !several) return undefined;
    const timer = setTimeout(() => {
      setTurn(turn + 1);
    }, TURN_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [running, several, turn]);
  const line = lines[turn % lines.length];
  if (line === undefined) return null;
  const { title, link_url: link } = line.announcement;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-b border-(--site-line-dark) px-[max(18px,4vw)] py-4">
      <p className="text-sm font-medium text-white max-sm:sr-only">Anuncios</p>
      <div className="flex flex-col gap-2">
        <Flap text={line.text} />
        <p aria-live="polite" className="sr-only">
          {title}
        </p>
        {several ? (
          <div aria-hidden="true" className="site-timer">
            <i key={turn} />
          </div>
        ) : null}
      </div>
      {link === null ? null : <AnnouncementLink href={link} title={title} />}
    </div>
  );
}

export function FlapBoard({ running }: { readonly running: boolean }): JSX.Element | null {
  const announcements = usePublicAnnouncements('clients').data?.data ?? [];
  const lines = announcements.flatMap((announcement) =>
    boardLines(announcement.title).map((text) => ({ announcement, text })),
  );
  return lines.length === 0 ? null : <Board lines={lines} running={running} />;
}
