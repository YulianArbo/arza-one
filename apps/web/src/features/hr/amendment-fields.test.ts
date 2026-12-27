import { expect, it } from 'vitest';

import { amendmentFields, amendmentFormSchema, type AmendmentOptions } from './amendment-fields';

// Formulario del otrosí (B52): lo que pide cada cambio y cómo se arma lo que recibe la API.

const ID = '01999a00-0000-7000-8000-0000000fd601';
const OPTIONS: AmendmentOptions = { workMode: 'on_site', positions: [], bands: [], signers: [] };

const keys = (kind: Parameters<typeof amendmentFields>[0]) =>
  amendmentFields(kind, OPTIONS).map(({ key }) => key);

const SIGNED = { company_signer_id: ID, message: '' };
const POSITION = {
  ...SIGNED,
  effective_on: '2026-12-28',
  position_id: ID,
  salary_band: 'B1',
  salary: '3000000',
  document: 'official',
  change_kind: 'acting',
  manager: 'Dirección General',
  acting_until: 'Hasta el 30/06/2027',
  mobility_request: '',
};

function problems(result: ReturnType<ReturnType<typeof amendmentFormSchema>['safeParse']>) {
  return result.error?.issues.map(({ path }) => path.join('.')) ?? [];
}

it('cada cambio pide solo lo suyo', () => {
  expect(keys('extension')).toEqual(['new_ends_on', 'company_signer_id', 'message']);
  expect(keys('position_salary')).toContain('acting_until');
  expect(keys('work_mode')).toContain('monthly_aid');
  const mode = amendmentFields('work_mode', OPTIONS).find(({ key }) => key === 'work_mode');
  expect(mode?.options?.map(({ value }) => value)).not.toContain('on_site');
});

it('una prórroga lleva su propio PDF y ninguna condición', () => {
  const values = { ...SIGNED, new_ends_on: '2027-06-30', message: 'Por favor revise' };
  const schema = amendmentFormSchema('extension');
  expect(schema.parse({ ...values, file_id: ID })).toMatchObject({
    change: { kind: 'extension', new_ends_on: '2027-06-30' },
    terms: null,
    file_id: ID,
    message: 'Por favor revise',
  });
  expect(problems(schema.safeParse(values))).toContain('file_id');
});

it('el encargo guarda su duración y los demás cambios la descartan', () => {
  const schema = amendmentFormSchema('position_salary');
  expect(schema.parse(POSITION)).toMatchObject({
    terms: { kind: 'position', acting_until: 'Hasta el 30/06/2027', mobility_request: null },
    file_id: null,
    message: null,
  });
  expect(problems(schema.safeParse({ ...POSITION, acting_until: '' }))).toContain('acting_until');
});

it('los errores apuntan al campo que hay que corregir', () => {
  const schema = amendmentFormSchema('position_salary');
  const wrong = { ...POSITION, manager: '', position_id: '', company_signer_id: '' };
  expect(problems(schema.safeParse(wrong))).toEqual(
    expect.arrayContaining(['manager', 'position_id', 'company_signer_id']),
  );
});

it('con un PDF propio no se envían condiciones', () => {
  const values = { ...POSITION, document: 'own', file_id: ID };
  expect(amendmentFormSchema('position_salary').parse(values)).toMatchObject({
    terms: null,
    file_id: ID,
  });
});
