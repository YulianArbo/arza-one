'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@arza/ui';
import { Trash2 } from 'lucide-react';
import type { JSX, ReactNode } from 'react';

import { AppModule } from '../../components/app-module';

// Botón «Franja» (28/12/2026) en todos sus estados, verbos y colores de módulo.

function Group(props: { readonly title: string; readonly children: ReactNode }): JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold">{props.title}</h3>
      <div className="flex flex-wrap items-center gap-3">{props.children}</div>
    </div>
  );
}

export function ButtonSection(): JSX.Element {
  return (
    <Card aria-labelledby="buttons-title">
      <CardHeader>
        <CardTitle id="buttons-title">Botones</CardTitle>
        <CardDescription>
          La franja lleva el color del módulo; el ícono y su movimiento salen del verbo.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <Group title="Clases">
          <Button>Crear registro</Button>
          <Button variant="secondary">Guardar borrador</Button>
          <Button variant="outline">Cancelar</Button>
          <Button variant="ghost">Ver más</Button>
          <Button variant="link">Abrir procedimiento</Button>
          <Button variant="outline" size="icon" aria-label="Eliminar ejemplo">
            <Trash2 aria-hidden="true" />
          </Button>
        </Group>
        <Group title="Aprobar y rechazar">
          <Button>Aprobar solicitud</Button>
          <Button variant="outline">Aprobar</Button>
          <Button variant="outline">Rechazar</Button>
          <ConfirmationExample />
        </Group>
        <StateExamples />
        <VerbExamples />
      </CardContent>
    </Card>
  );
}

function StateExamples(): JSX.Element {
  return (
    <Group title="Estados">
      <Button disabled>Enviar a aprobación</Button>
      <Button variant="outline" disabled>
        Enviar a revisión
      </Button>
      <Button pending action="Guardar">
        Guardando…
      </Button>
      <Button variant="outline" pending action="Enviar">
        Enviando…
      </Button>
      <Button variant="outline" failed>
        Reenviar
      </Button>
    </Group>
  );
}

const VERBS = [
  'Guardar',
  'Registrar',
  'Generar',
  'Solicitar',
  'Agendar',
  'Enviar',
  'Publicar',
  'Subir archivo',
  'Confirmar',
  'Firmar',
  'Iniciar',
  'Siguiente',
  'Ver detalle',
  'Buscar',
  'Descargar',
  'Historial',
  'Imprimir',
  'Copiar',
  'Calcular',
  'Editar',
  'Devolver',
  'Compartir',
  'Ampliar plazo',
  'Suspender acceso',
  'Comentar',
  'Descartar',
  'Eliminar',
  'Archivar',
] as const;

function VerbExamples(): JSX.Element {
  return (
    <Group title="Ícono y movimiento según el verbo">
      {VERBS.map((verb) => (
        <Button key={verb} variant="outline">
          {verb}
        </Button>
      ))}
    </Group>
  );
}

/** Acción irreversible (16.5): el diálogo nombra el registro y la consecuencia. */
function ConfirmationExample(): JSX.Element {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">Anular registro</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>¿Anular el registro EJ-2026-0001?</AlertDialogTitle>
        <AlertDialogDescription>
          El registro quedará anulado y no podrá volver a usarse. Esta acción no se puede deshacer.
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction>Anular registro</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const MODULES = [
  ['inicio', 'Inicio'],
  ['mis-tareas', 'Mis tareas'],
  ['mi-espacio', 'Mi espacio'],
  ['asistente', 'Asistente'],
  ['terceros', 'Terceros'],
  ['comercial', 'Comercial'],
  ['contratos', 'Contratos'],
  ['proyectos', 'Proyectos'],
  ['servicio', 'Servicio'],
  ['compras', 'Compras'],
  ['finanzas', 'Finanzas'],
  ['talento-y-sst', 'Talento y SST'],
  ['documentos', 'Documentos'],
  ['archivos', 'Archivos'],
  ['direccion', 'Dirección'],
  ['calidad', 'Calidad'],
  ['innovacion', 'Innovación'],
  ['sitio-web', 'Sitio web'],
  ['privacidad', 'Privacidad'],
  ['administracion', 'Administración'],
  ['auditoria', 'Auditoría'],
  ['estado-del-sistema', 'Estado del sistema'],
  ['toda-la-plataforma', 'En toda la plataforma'],
  ['perfil', 'Mi perfil'],
  ['acceso', 'Acceso'],
  ['portal-inicio', 'Portal: Inicio'],
  ['portal-proyectos', 'Portal: Proyectos'],
  ['portal-por-aprobar', 'Portal: Por aprobar'],
  ['portal-firmas', 'Portal: Contratos y firmas'],
  ['portal-facturas', 'Portal: Facturas'],
  ['portal-soporte', 'Portal: Soporte'],
  ['portal-documentos', 'Portal: Documentos'],
  ['portal-usuarios', 'Portal: Usuarios'],
  ['portal-mis-datos', 'Portal: Mis datos'],
  ['enlaces', 'Enlaces para clientes'],
] as const;

/** Los dos botones de cada módulo, con su color. */
export function ModuleColorSection(): JSX.Element {
  return (
    <Card aria-labelledby="module-colors-title">
      <CardHeader>
        <CardTitle id="module-colors-title">Color de cada módulo</CardTitle>
        <CardDescription>El color sale de la ruta; ninguna pantalla lo escribe.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {MODULES.map(([slug, name]) => (
            <li key={slug}>
              <AppModule module={slug} className="flex flex-col gap-3">
                <span className="font-medium">{name}</span>
                <span className="flex flex-wrap gap-3">
                  <Button action="Crear">Principal</Button>
                  <Button variant="outline" action="Ver">
                    Secundario
                  </Button>
                </span>
              </AppModule>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
