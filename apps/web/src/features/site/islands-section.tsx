import { Badge } from '@arza/ui';
import type { JSX, ReactNode } from 'react';

import { AppFrame } from './app-frame';
import { SiteArt } from './site-art';

// «De las islas a una sola empresa» (vitrina con material real, 12/2026): la historia de la marca
// contada con el desplazamiento. En escritorio las piezas sueltas convergen en ARZA ONE mientras se
// baja (globals.css, site-islands); en celular, sin soporte o con movimiento reducido, se ven
// primero las piezas y luego la plataforma, sin animación.

function Island(props: { readonly name: string; readonly children: ReactNode }): JSX.Element {
  return (
    <li className="site-island overflow-hidden rounded-xl border bg-card" data-island={props.name}>
      {props.children}
    </li>
  );
}

const CELLS = ['Cliente', 'Valor', 'Mes', 'A-104', '#REF!', 'oct', 'A-105', '???', 'nov'] as const;

function Spreadsheet(): JSX.Element {
  return (
    <Island name="hoja">
      <p className="border-b px-3 py-2 text-xs font-medium">Ventas_FINAL_v7.xlsx</p>
      <div className="grid grid-cols-3 text-xs">
        {CELLS.map((cell, index) => (
          <span key={cell} className="border-r border-b px-3 py-2 text-muted-foreground">
            {index === 4 ? <span className="text-destructive">{cell}</span> : cell}
          </span>
        ))}
      </div>
    </Island>
  );
}

function Chat(): JSX.Element {
  return (
    <Island name="chat">
      <div className="flex flex-col gap-2 p-4 text-sm">
        <p className="self-start rounded-xl bg-muted px-3 py-2">
          ¿Quién tiene el contrato firmado?
        </p>
        <p className="self-end rounded-xl bg-action px-3 py-2 text-action-foreground">
          Creo que Andrés, pero hoy no vino.
        </p>
      </div>
    </Island>
  );
}

function PaperFile(): JSX.Element {
  return (
    <Island name="papel">
      <div className="relative aspect-4/3">
        <SiteArt name="pila" sizes="(min-width: 64rem) 20rem, 50vw" />
      </div>
    </Island>
  );
}

function Mail(): JSX.Element {
  return (
    <Island name="correo">
      <div className="flex flex-col gap-1 p-4">
        <p className="text-sm font-medium">RE: RE: RE: Aprobar la compra</p>
        <p className="text-xs text-muted-foreground">Le reenvío la cadena para que la revise…</p>
      </div>
    </Island>
  );
}

function Note(): JSX.Element {
  return (
    <Island name="nota">
      <div className="flex flex-col gap-1 p-4">
        <p className="text-xs text-muted-foreground">Recordatorio</p>
        <p className="text-sm font-medium">Responder la petición. ¿Vencía hoy?</p>
      </div>
    </Island>
  );
}

const CONNECTED = [
  { label: 'Procedimiento de compras', area: 'Documentos', status: 'Vigente', tone: 'success' },
  { label: 'Ventas del trimestre', area: 'Comercial', status: 'Al día', tone: 'success' },
  { label: 'Contrato de soporte', area: 'Contratos', status: 'Firmado', tone: 'success' },
  { label: 'Orden de compra', area: 'Compras', status: 'Aprobada', tone: 'success' },
  { label: 'Petición radicada', area: 'PQRSF', status: '3 días hábiles', tone: 'info' },
] as const;

const MENU = ['Su jornada', 'Documentos', 'Comercial', 'Contratos', 'Compras', 'PQRSF'] as const;

function Connected(): JSX.Element {
  return (
    <div className="site-island-core">
      <AppFrame
        label="Las mismas tareas reunidas en ARZA ONE, con datos de ejemplo"
        screen="Su jornada"
        menu={MENU}
        active={0}
      >
        <ul className="divide-y">
          {CONNECTED.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3 px-5 py-4">
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{row.label}</span>
                <span className="text-xs text-muted-foreground">{row.area}</span>
              </span>
              <Badge tone={row.tone} className="shrink-0">
                {row.status}
              </Badge>
            </li>
          ))}
        </ul>
      </AppFrame>
    </div>
  );
}

export function IslandsSection(): JSX.Element {
  return (
    <section aria-labelledby="islas-titulo" className="site-islands">
      <div className="site-islands-stage">
        <h2 id="islas-titulo" className="site-islands-title site-frame">
          <span className="site-islands-before">
            Sus procesos, sus datos y su gente viven en islas.
          </span>{' '}
          <span className="site-islands-after">ARZA ONE los conecta.</span>
        </h2>
        <ul aria-hidden="true" className="site-islands-pieces">
          <Spreadsheet />
          <Chat />
          <PaperFile />
          <Mail />
          <Note />
        </ul>
        <Connected />
      </div>
    </section>
  );
}
