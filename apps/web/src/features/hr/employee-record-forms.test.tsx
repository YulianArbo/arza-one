import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { chooseOption } from '../../test-support/choose-option';
import { json, noContent, type SentRequest } from '../../test-support/fake-api';
import { openRecordTab, openRow } from '../../test-support/hr-fixtures';
import { LOCATION_ROUTES } from '../../test-support/party-fixtures';
import { EMPLOYEE_ID } from './hr-fixtures';
import { FILE, HR, ID, PATH, PERSONAL, saved, serve, STUDY, VERIFIER } from './record-fixtures';

// Formularios de la ficha (B52): lo opcional vacío viaja como nulo, lo obligatorio se exige y
// guardar una fila no toca las demás.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const REFERENCE = {
  id: ID,
  name: 'Luz Ficticia',
  type: 'work',
  relationship: 'Jefa anterior',
  phone: '+57 300 000 0001',
  checked_on: null,
  result: null,
  note: 'Llamar en la tarde',
  checked_by: null,
};
const CHECK = {
  id: FILE,
  source: 'police',
  checked_on: '2026-12-01',
  result: 'clear',
  note: null,
  checked_by: null,
};
const JOB = {
  id: ID,
  company: 'Empresa ficticia',
  position: 'Auxiliar',
  starts_on: '2018-01-01',
  ends_on: '2020-01-01',
  support_file_id: null,
  verification: 'missing_support',
  verified_by: null,
  verified_on: null,
};

const noMatches = () => json({ sources: [], data: [] });
const LISTS = {
  'GET /v1/reference-lists/institutions': noMatches,
  'GET /v1/reference-lists/programs': noMatches,
};

/** Abre el formulario del botón dado y devuelve cómo encontrar sus campos y guardarlo. */
async function openForm(button: string) {
  await userEvent.click(await screen.findByRole('button', { name: button }));
  const dialog = await screen.findByRole('dialog');
  return {
    dialog,
    field: (label: string) => within(dialog).getByLabelText(label),
    save: (label: string) =>
      userEvent.click(within(dialog).getByRole('button', { name: `Guardar ${label}` })),
  };
}

async function expectSaved(sent: readonly SentRequest[], change: object): Promise<void> {
  await vi.waitFor(() => {
    expect(saved(sent)?.body).toMatchObject({ change });
  });
}

it('muestra lo que registró la persona y marca lo que falta', async () => {
  const data = {
    ...PERSONAL.data,
    rural_area: 'Vereda ficticia',
    personal_email: 'ana@prueba.co',
    emergency_contact: { name: 'Luis Ficticio', phone: '+57 300 000 0002' },
    education_level: 'technical',
    marital_status: 'single',
    military_status: 'not_required',
  };
  serve(HR, { personal: { ...PERSONAL, data } });
  expect(await screen.findByText('Luis Ficticio · +57 300 000 0002')).toBeInTheDocument();
  for (const text of ['Vereda ficticia', 'Técnico', 'Soltero(a)', 'No obligado(a)']) {
    expect(screen.getByText(text)).toBeInTheDocument();
  }
  expect(screen.getByText('Localidad o comuna').nextSibling).toHaveTextContent('Sin registrar');
});

it('una ficha sin datos muestra cada uno sin registrar', async () => {
  const identity = {
    id_type: null,
    id_type_label: null,
    id_number: null,
    first_name: 'Ana',
    last_name: 'Prueba',
  };
  serve(HR, { personal: { ...PERSONAL, version: 0, identity, place: null, data: {} } });
  expect((await screen.findByText('Nacimiento')).nextSibling).toHaveTextContent('Sin registrar');
  // El encabezado también muestra el documento; el de la sección es el último.
  const own = screen.getAllByText('Documento', { selector: 'dt' }).at(-1);
  expect(own?.nextSibling).toHaveTextContent('Sin registrar');
});

it('guarda los datos personales con lo voluntario vacío y el contacto de emergencia', async () => {
  const sent = serve(HR, {}, LOCATION_ROUTES);
  const form = await openForm('Editar datos personales');
  await userEvent.type(
    form.field('Contacto de emergencia: nombre (recomendable)'),
    'Luis Ficticio',
  );
  await userEvent.type(
    form.field('Contacto de emergencia: teléfono (recomendable)'),
    '+57 300 000 0002',
  );
  await chooseOption(form.dialog, 'Barrio', 'Carrizal');
  await form.save('datos personales');
  await expectSaved(sent, {
    section: 'personal',
    data: {
      personal_email: null,
      marital_status: null,
      military_status: null,
      municipality_code: '08001',
      zone: 'Metropolitana',
      neighborhood: 'Carrizal',
      emergency_contact: { name: 'Luis Ficticio', phone: '+57 300 000 0002' },
    },
  });
});

it('no guarda los datos personales vacíos y dice qué falta', async () => {
  const sent = serve(HR, { personal: { ...PERSONAL, version: 0, data: {} } }, LOCATION_ROUTES);
  const form = await openForm('Editar datos personales');
  await form.save('datos personales');
  await vi.waitFor(() => {
    expect(form.field('Fecha de nacimiento')).toBeInvalid();
  });
  expect(form.field('Nacionalidad')).toHaveValue('Colombiana');
  expect(saved(sent)).toBeUndefined();
});

it('agrega una referencia sin verificar y conserva las consultas', async () => {
  const data = { references: [REFERENCE], background: [CHECK] };
  const sent = serve(HR, { references: { section: 'references', version: 1, data } });
  await openRecordTab('Referencias');
  expect(await screen.findByText(/Sin verificar/u)).toBeInTheDocument();
  await openRow('Luz Ficticia');
  expect(screen.getByText('Llamar en la tarde')).toBeInTheDocument();
  await openRow('Policía Nacional');
  expect(screen.getByText('Verificado el 01/12/2026')).toBeInTheDocument();
  const form = await openForm('Agregar referencia');
  await userEvent.type(form.field('Nombre de la persona'), 'Otra Ficticia');
  await userEvent.selectOptions(form.field('Tipo'), 'personal');
  await userEvent.type(form.field('Relación con el colaborador'), 'Vecina');
  await userEvent.type(form.field('Teléfono'), '+57 300 000 0003');
  await form.save('referencia');
  await expectSaved(sent, {
    section: 'references',
    data: {
      references: [{ name: 'Luz Ficticia' }, { name: 'Otra Ficticia', checked_on: null }],
      background: [{ id: FILE, source: 'police' }],
    },
  });
});

it('registra el resultado de una referencia que ya estaba', async () => {
  const reference = { ...REFERENCE, checked_on: '2026-11-30', result: 'no_answer' };
  const data = { references: [{ ...reference, checked_by: VERIFIER }], background: [] };
  const sent = serve(HR, { references: { section: 'references', version: 1, data } });
  await openRecordTab('Referencias');
  expect(await screen.findByText(/No contestó/u)).toBeInTheDocument();
  await openRow('Luz Ficticia');
  const form = await openForm('Editar Luz Ficticia');
  await userEvent.selectOptions(form.field('Resultado'), 'confirmed');
  await form.save('referencia');
  await expectSaved(sent, {
    data: { references: [{ id: ID, result: 'confirmed', checked_on: '2026-11-30' }] },
  });
});

it('una consulta con anotaciones exige describirlas', async () => {
  const check = { ...CHECK, result: 'flagged', note: 'Anotación ficticia' };
  const data = { references: [], background: [check] };
  const sent = serve(HR, { references: { section: 'references', version: 1, data } });
  await openRecordTab('Referencias');
  await openRow('Policía Nacional');
  expect(await screen.findByText('Anotación ficticia')).toBeInTheDocument();
  const form = await openForm('Editar Policía Nacional del 01/12/2026');
  const note = form.field('Observación (obligatoria si hay anotaciones)');
  await userEvent.clear(note);
  await form.save('consulta');
  await vi.waitFor(() => {
    expect(note).toBeInvalid();
  });
  expect(saved(sent)).toBeUndefined();
  await userEvent.type(note, 'Aclarada con la persona');
  await form.save('consulta');
  await expectSaved(sent, { data: { background: [{ note: 'Aclarada con la persona' }] } });
});

it('un curso exige sus horas y se agrega sin tocar los demás estudios', async () => {
  const sent = serve(HR, { studies: { section: 'studies', version: 2, data: [STUDY] } }, LISTS);
  await openRecordTab('Estudios y cursos');
  const form = await openForm('Agregar estudio');
  await userEvent.selectOptions(form.field('Nivel'), 'course');
  await userEvent.type(form.field('Título o nombre del curso'), 'Curso ficticio');
  await userEvent.type(form.field('Institución'), 'Instituto ficticio');
  await userEvent.type(form.field('Fecha de grado o de terminación'), '2026-06-01');
  await form.save('estudio');
  const hours = form.field('Intensidad en horas (obligatoria si es un curso)');
  await vi.waitFor(() => {
    expect(hours).toBeInvalid();
  });
  expect(saved(sent)).toBeUndefined();
  await userEvent.type(hours, '40');
  await form.save('estudio');
  await expectSaved(sent, { data: [{ id: ID }, { title: 'Curso ficticio', hours: 40 }] });
});

it('devuelve a revisión un curso verificado y muestra sus horas', async () => {
  const verify = `${PATH}/record/studies/${ID}/actions/verify`;
  const course = {
    ...STUDY,
    level: 'course',
    hours: 40,
    verification: 'verified',
    verified_by: VERIFIER,
    verified_on: '2026-12-01',
  };
  const sent = serve(
    HR,
    { studies: { section: 'studies', version: 2, data: [course] } },
    { [`POST ${verify}`]: () => noContent() },
  );
  await openRecordTab('Estudios y cursos');
  expect(await screen.findByText(/40 horas/u)).toBeInTheDocument();
  await openRow('Técnico ficticio');
  const button = { name: 'Devolver a revisión: Técnico ficticio' };
  await userEvent.click(screen.getByRole('button', button));
  await vi.waitFor(() => {
    expect(sent.find(({ path }) => path === verify)?.body).toEqual({ verified: false });
  });
});

it('edita una experiencia terminada sin soporte y la quita', async () => {
  const record = { section: 'experience', version: 1, data: [JOB], total_months: 24 };
  const sent = serve(HR, { experience: record });
  await openRecordTab('Experiencia');
  expect(await screen.findByText(/01\/01\/2018 a 01\/01\/2020/u)).toBeInTheDocument();
  await openRow('Empresa ficticia');
  expect(screen.queryByRole('button', { name: /Abrir el soporte/u })).toBeNull();
  const form = await openForm('Editar Empresa ficticia');
  await userEvent.clear(form.field('Hasta (vacío si es el trabajo actual)'));
  await form.save('experiencia');
  await expectSaved(sent, { data: [{ id: ID, ends_on: null, support_file_id: null }] });
  await userEvent.click(await screen.findByRole('button', { name: 'Quitar Empresa ficticia' }));
  // Quitar pregunta primero y nombra lo que sale; al cancelar no se guarda nada.
  const puts = () => sent.filter(({ method }) => method === 'PUT').length;
  const before = puts();
  const question = await screen.findByRole('alertdialog', { name: 'Quitar Empresa ficticia' });
  await userEvent.click(within(question).getByRole('button', { name: 'Cancelar' }));
  expect(puts()).toBe(before);
  await userEvent.click(screen.getByRole('button', { name: 'Quitar Empresa ficticia' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Sí, quitar' }));
  await vi.waitFor(() => {
    const last = sent.filter(({ method }) => method === 'PUT').at(-1);
    expect(last?.body).toEqual({ change: { section: 'experience', data: [] } });
  });
});

it('una sección que no se pudo traer lo dice', async () => {
  serve(HR, {}, { [`GET ${PATH}/record/studies`]: () => json({}, 500) });
  await openRecordTab('Estudios y cursos');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
});
