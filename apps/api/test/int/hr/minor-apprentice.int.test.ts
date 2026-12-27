import { expect, it } from 'vitest';

import { addDays, bogotaToday } from '../../../src/modules/core/index.js';
import { FormScenario } from '../doc/support/form-scenario.js';
import { publishPrivateForm } from './support/certificate-word.js';
import { availableFile } from './support/people-fixture.js';
import {
  contractAction,
  detailOf,
  preparingHiring,
  recordForFormat,
  saveTerms,
  type PreparationContext,
} from './support/preparation-fixture.js';
import { personalData, saveSection } from './support/record-fixture.js';

// Aprendiz de 15 a 17 años (B52, etapa 4; Ley 1098 de 2006, art. 113): solo con la autorización del
// Inspector de Trabajo, y su representante legal firma también. Datos ficticios.

const scenario = new FormScenario('aprendiz menor de edad');
const day = (offset: number) => addDays(bogotaToday(scenario.clock.now()), offset);
const yearsAgo = (years: number) => day(-Math.round(years * 365.25));

function apprenticeTerms(minor: object | null, hours: number): object {
  return {
    type: 'apprenticeship',
    workplace: 'Oficina ficticia de Barranquilla',
    schedule: 'Lunes a viernes de 8:00 a. m. a 2:00 p. m.',
    institution: 'SENA',
    center: 'Centro ficticio',
    program: 'Análisis y desarrollo de software',
    level: 'technologist',
    training_mode: 'traditional',
    enrollment: '0000000',
    school_starts_on: day(0),
    school_ends_on: day(90),
    practice_starts_on: day(91),
    practice_ends_on: day(180),
    weekly_hours: hours,
    tutor_name: 'Tutora Ficticia',
    tutor_position: 'Líder técnica',
    practice_area: 'Desarrollo',
    minor,
  };
}

const minor = {
  guardian_name: 'Madre Ficticia',
  guardian_document: 'CC 1000000',
  guardian_relationship: 'mother',
  guardian_email: 'madre@familia.test',
  number: '001-2026',
  issued_on: day(-5),
  file_id: crypto.randomUUID(),
};

/** A los 14 años la ficha no lo admite; a los 16, sí. */
async function onlyFromFifteen(context: PreparationContext): Promise<void> {
  const { employee } = await detailOf(scenario, context.hr, context.path);
  const born = { birth_date: yearsAgo(14.5), id_issued_on: yearsAgo(7) };
  const tooYoung = await saveSection(
    scenario,
    context.hr,
    context.employeeId,
    { section: 'personal', data: personalData(born) },
    employee.version,
  );
  expect(tooYoung.status).toBe(422);
  expect(tooYoung.text).toContain('15 años');
  await recordForFormat(scenario, context, { ...born, birth_date: yearsAgo(16.5) });
}

async function signersOf(context: PreparationContext) {
  return scenario.inTenant(async (tx) => {
    const contract = await tx.hrContract.findFirstOrThrow({
      where: { employeeId: context.employeeId },
    });
    return tx.sigSigner.findMany({
      where: { envelopeId: contract.envelopeId ?? '' },
      orderBy: { signOrder: 'asc' },
    });
  });
}

it('el menor sin autorización no avanza; con ella firma también su representante', async () => {
  const context = await preparingHiring(scenario, {
    contract_type: 'apprenticeship',
    ends_on: day(180),
  });
  await onlyFromFifteen(context);
  await publishPrivateForm(
    scenario,
    'CT-GTH-003',
    'Aprendiz {nombre} / {representante_nombre} / {autorizacion_inspector}',
  );
  expect((await saveTerms(scenario, context, apprenticeTerms(null, 30))).status).toBe(204);
  const blocked = await contractAction(scenario, context, 'generate');
  expect(blocked.status).toBe(409);
  expect(blocked.text).toContain('Inspector de Trabajo');

  expect((await saveTerms(scenario, context, apprenticeTerms(minor, 30))).status).toBe(422);
  const authorized = { ...minor, file_id: await availableFile(scenario, context.hr) };
  expect((await saveTerms(scenario, context, apprenticeTerms(authorized, 40))).status).toBe(204);
  expect((await contractAction(scenario, context, 'generate')).text).toContain('30 horas');
  expect((await saveTerms(scenario, context, apprenticeTerms(authorized, 30))).status).toBe(204);
  const generated = await contractAction(scenario, context, 'generate');
  expect(generated.status, generated.text).toBe(204);
  await scenario.renderPdfs();
  const sent = await contractAction(scenario, context, 'send');
  expect(sent.status, sent.text).toBe(204);
  const signers = await signersOf(context);
  expect(signers.map(({ kind, name }) => [kind, name === minor.guardian_name])).toEqual([
    ['client', false],
    ['client', true],
    ['company', false],
  ]);
  expect(signers[1]).toMatchObject({ email: minor.guardian_email, idNumber: 'CC 1000000' });
});
