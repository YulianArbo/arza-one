import { screen, within } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FunnelReportPanel } from '../features/crm/funnel-report';
import { LeadList } from '../features/crm/lead-list';
import { QuoteDetailPanel } from '../features/crm/quote-detail';
import { ServicesPanel } from '../features/crm/services-panel';
import { MyHours } from '../features/projects/my-hours';
import { ProjectDetailPanel } from '../features/projects/project-detail';
import { ProjectList } from '../features/projects/project-list';
import { PqrsfInbox } from '../features/service/pqrsf-inbox';
import { SurveysPage } from '../features/service/surveys-page';
import { TicketDetailPanel } from '../features/service/ticket-detail';
import { TicketInbox } from '../features/service/ticket-inbox';
import { CARE_AGENT, serveCare } from '../test-support/care-fixtures';
import { Screen } from '../test-support/core-fixtures';
import { COMMERCIAL, serveCrm } from '../test-support/crm-fixtures';
import { renderWithApi } from '../test-support/fake-api';
import { openRecordTab, openRow } from '../test-support/hr-fixtures';
import { PROJECT_ID, PROJECT_LEADER, serveProjects } from '../test-support/project-fixtures';
import { QUOTE_ID, QUOTER, serveQuotes } from '../test-support/quote-fixtures';
import { SERVICE_AGENT, TICKET_ID, serveService } from '../test-support/service-fixtures';
import { searchList } from '../test-support/search';

// Las tablas anchas de Comercial, Proyectos y Servicio en el celular (29/12/2026): filas que se
// abren con los mismos datos y las mismas acciones que la tabla.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/app',
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

interface Case {
  readonly name: string;
  readonly serve: () => unknown;
  readonly panel: JSX.Element;
  readonly tab?: string;
  /** La lista y un texto de la fila que se abre. */
  readonly list: string;
  readonly row: string;
  /** Datos y botones que la fila abierta debe conservar. */
  readonly texts: readonly string[];
  /** Buscador de los listados que solo muestran lo que se consulta. */
  readonly search?: string;
}

const crm = (): unknown => serveCrm(COMMERCIAL);
const quotes = (): unknown => serveQuotes(QUOTER);
const projects = (): unknown => serveProjects(PROJECT_LEADER);
const service = (): unknown => serveService(SERVICE_AGENT);
const care = (): unknown => serveCare(CARE_AGENT);
const project = <ProjectDetailPanel id={PROJECT_ID} />;

const CASES: readonly Case[] = [
  {
    name: 'prospectos',
    serve: crm,
    panel: <LeadList />,
    search: 'Buscar por código, nombre o empresa',
    list: 'Prospectos',
    row: 'Laura',
    texts: ['Abrir la ficha'],
  },
  {
    name: 'informe del embudo',
    serve: crm,
    panel: <FunnelReportPanel />,
    list: 'Registro de oportunidades RE-COM-001',
    row: 'OPO-2026',
    texts: ['Creada', 'Valor', 'Prob.', 'Ponderado', 'Cierre', 'Responsable'],
  },
  {
    name: 'ítems de la cotización',
    serve: quotes,
    panel: <QuoteDetailPanel id={QUOTE_ID} />,
    tab: 'Ítems',
    list: 'Ítems de la cotización',
    row: 'Desarrollo a la medida',
    texts: ['Cantidad'],
  },
  {
    name: 'portafolio',
    serve: quotes,
    panel: <ServicesPanel />,
    list: 'Servicios del portafolio',
    row: 'SRV-0001',
    texts: ['Impuesto', 'Editar'],
  },
  {
    name: 'proyectos',
    serve: projects,
    panel: <ProjectList />,
    search: 'Buscar por código, nombre o cliente',
    list: 'Proyectos',
    row: 'PRY-2026-0001',
    texts: ['Líder', 'Fechas', '50 %', 'Abrir el proyecto'],
  },
  {
    name: 'pendientes',
    serve: projects,
    panel: project,
    tab: 'Pendientes',
    list: 'Lista de pendientes',
    row: 'Descargar facturas',
    texts: ['Sin criterios de aceptación', 'Alta', '#1 Facturación', 'Editar'],
  },
  {
    name: 'horas del proyecto',
    serve: projects,
    panel: project,
    tab: 'Horas',
    list: 'Horas del proyecto',
    row: 'Devuelta',
    texts: ['General', 'No', 'Indique el ítem.'],
  },
  {
    name: 'mis horas',
    serve: projects,
    panel: <MyHours />,
    list: 'Sus horas',
    row: '2 h',
    texts: ['General', 'No', 'Indique el ítem.', 'Abrir el proyecto'],
  },
  {
    name: 'riesgos',
    serve: projects,
    panel: project,
    tab: 'Riesgos',
    list: 'Riesgos del proyecto',
    row: 'proveedor de pagos',
    texts: ['Encapsular la integración.', 'Actualizar'],
  },
  {
    name: 'versiones liberadas',
    serve: projects,
    panel: project,
    tab: 'Liberaciones',
    list: 'Versiones liberadas',
    row: '1.0.0',
    texts: ['Primera versión.', 'Liberó'],
  },
  {
    name: 'incidentes',
    serve: projects,
    panel: project,
    tab: 'Incidentes',
    list: 'Incidentes del proyecto (FT-TEC-004)',
    row: 'Caída del portal',
    texts: ['Con datos personales', 'Detectado', 'Resolver'],
  },
  {
    name: 'tiquetes',
    serve: service,
    panel: <TicketInbox />,
    list: 'Tiquetes: Todos los abiertos',
    row: 'TIQ-2026-0001',
    texts: ['Prioridad', 'Responsable', 'Vence', 'Reloj', 'Abrir el tiquete'],
  },
  {
    name: 'compensaciones',
    serve: service,
    panel: <TicketDetailPanel id={TICKET_ID} />,
    tab: 'Compensaciones',
    list: 'Compensaciones del tiquete (RE-SAC-001)',
    row: '150.000',
    texts: ['Se superó el plazo de solución.', 'Aprobar', 'Rechazar'],
  },
  {
    name: 'PQRSF',
    serve: care,
    panel: <PqrsfInbox />,
    list: 'PQRSF: Abiertas',
    row: 'PQRSF-2026-0001',
    texts: ['Presentada por', 'Responsable', 'Vence', 'Plazo', 'Abrir la PQRSF'],
  },
  {
    name: 'respuestas de la encuesta',
    serve: care,
    panel: <SurveysPage />,
    list: 'Respuestas del periodo',
    row: 'TIQ-2026-0001',
    texts: ['Recomendación', 'Satisfacción', 'Comentario', 'Respondió'],
  },
];

describe('las tablas en el celular', () => {
  it.each(CASES)('$name: la fila abierta conserva datos y acciones', async (item) => {
    item.serve();
    renderWithApi(<Screen>{item.panel}</Screen>);
    if (item.tab !== undefined) await openRecordTab(item.tab);
    if (item.search !== undefined) await searchList(item.search, 'PRY');
    const list = await screen.findByRole('list', { name: item.list });
    expect(screen.queryByRole('table')).toBeNull();
    if (within(list).queryAllByRole('button', { expanded: true }).length === 0) {
      await openRow(item.row);
    }
    for (const text of item.texts) {
      expect(within(list).getAllByText(text)[0]).toBeVisible();
    }
  });
});
