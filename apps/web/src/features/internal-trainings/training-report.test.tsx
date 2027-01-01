import type { TrainingReportResponse } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, noContent, type SentRequest } from '../../test-support/fake-api';
import { openDialog, sentTo, serveSst, show } from '../sst/sst-test-support';
import { REPORT } from './quiz-fixtures';
import { PUBLISHED_DETAIL, SESSION_DETAIL } from './training-fixtures';
import { TrainingReport } from './training-report';

// Informe de una capacitación (B53): cifras del servidor, descargas, observaciones y su PDF.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/mi-espacio/capacitaciones-internas',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:r'), revokeObjectURL: vi.fn() }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const PATH = `/v1/hr/internal-trainings/${PUBLISHED_DETAIL.id}`;

function open(change: Partial<TrainingReportResponse> = {}, routes: object = {}): SentRequest[] {
  const sent = serveSst(
    {
      [`GET ${PATH}`]: () => json(PUBLISHED_DETAIL),
      [`GET ${PATH}/report`]: () => json({ ...REPORT, ...change }),
      'GET /v1/reports/internal_training/downloads': () =>
        json({ total: 0, by_person: [], data: [] }),
      ...routes,
    },
    ['hr.employee.read'],
  );
  show(<TrainingReport id={PUBLISHED_DETAIL.id} />);
  return sent;
}

it('muestra las cifras del servidor, con la adherencia junto a la cobertura', async () => {
  open();
  expect(await screen.findByText('Provisional')).toBeInTheDocument();
  expect(screen.getAllByText('Por asignar')).toHaveLength(2);
  expect(screen.getByText('50 % (1 de 2)')).toBeInTheDocument();
  expect(screen.getByText(REPORT.results.conclusion)).toBeInTheDocument();
  const people = within(screen.getByRole('region', { name: 'Asistencia y calificación' }));
  expect(people.getByText('Sin nota')).toBeInTheDocument();
  expect(screen.getByText('Sin respuestas')).toBeInTheDocument();
  expect(screen.getByText('El PDF se genera al cerrar la capacitación.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /PDF/u })).not.toBeInTheDocument();
});

it('descarga el Excel', async () => {
  const sent = open(
    {},
    {
      [`POST ${PATH}/report/export`]: () =>
        new Response('PK', {
          headers: { 'Content-Disposition': 'attachment; filename="informe.xlsx"' },
        }),
    },
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Descargar Excel' }));
  expect(await screen.findByText('Descargamos el informe en Excel.')).toBeInTheDocument();
  expect(sentTo(sent, '/report/export')).toBeDefined();
});

it('quien la cargó escribe las observaciones mientras está abierta', async () => {
  const sent = open({}, { [`PATCH ${PATH}/observations`]: noContent });
  const dialog = within(await openDialog('Escribir observaciones'));
  await userEvent.type(dialog.getByLabelText(/^Observaciones/u), 'Conviene repasar el cierre.');
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar observaciones' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/observations')?.body).toEqual({
      observations: 'Conviene repasar el cierre.',
    });
  });
  expect(sentTo(sent, '/observations')?.headers['If-Match']).toContain('3');
});

it('definitivo: no se cambia y su PDF se descarga cuando está listo', async () => {
  const openTab = vi.spyOn(window, 'open').mockReturnValue(null);
  const { modality, due_on, scheduled_on, start_time } = SESSION_DETAIL;
  open(
    {
      status: 'final',
      pdf: 'ready',
      observations: 'Listo.',
      closed_by: 'Talento Prueba',
      format: { ...REPORT.format, code: 'XX-000', version: '02' },
      training: {
        ...REPORT.training,
        ...{ modality, due_on, scheduled_on, start_time },
        stage: 'closed',
      },
      people: REPORT.people.map((person, index) => ({ ...person, attended: index === 0 })),
    },
    {
      [`GET ${PATH}`]: () => json({ ...PUBLISHED_DETAIL, stage: 'closed' }),
      [`POST ${PATH}/report/download-link`]: () =>
        json({ url: 'https://archivos.test/informe', expires_at: '2027-01-06T15:05:00.000Z' }),
    },
  );
  expect(await screen.findByText('Definitivo')).toBeInTheDocument();
  expect(screen.getByText('01/12/2026, 14:30')).toBeInTheDocument();
  expect(screen.getByText('Sin adjuntar')).toBeInTheDocument();
  expect(screen.getByText('Talento Prueba')).toBeInTheDocument();
  expect(screen.queryByText('Por asignar')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /observaciones/u })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Descargar PDF/u }));
  await vi.waitFor(() => {
    expect(openTab).toHaveBeenCalledWith('https://archivos.test/informe', '_self');
  });
});

it('recién cerrada avisa que el PDF se está generando; sin personas también se ve', async () => {
  const results = { ...REPORT.results, coverage: null, adherence: null, covered: 0, invited: 0 };
  open({ status: 'final', pdf: 'pending', people: [], results });
  expect(await screen.findByText(/El PDF se está generando/u)).toBeInTheDocument();
  expect(screen.getByText('No tiene personas convocadas.')).toBeInTheDocument();
  expect(screen.getByText('Nadie ha respondido')).toBeInTheDocument();
});
