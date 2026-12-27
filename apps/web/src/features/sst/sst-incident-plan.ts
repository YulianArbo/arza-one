import type { HrField } from '../hr/hr-form';

// Campos y acciones del plan que sale de la investigación de un incidente (B37).

const ACTION_SLOTS = ['1', '2', '3'] as const;

interface PlanAction {
  readonly description: string;
  readonly responsible_id: string;
  readonly due_on: string;
}

export function actionsOf(values: Record<string, string>): PlanAction[] {
  return ACTION_SLOTS.flatMap((slot) => {
    const description = values[`description_${slot}`] ?? '';
    if (description.trim() === '') return [];
    const responsible = values[`responsible_${slot}`] ?? '';
    return [{ description, responsible_id: responsible, due_on: values[`due_${slot}`] ?? '' }];
  });
}

export function planFields(
  people: readonly { value: string; label: string }[],
): readonly HrField[] {
  return [
    {
      key: 'immediate_causes',
      label: 'Causas inmediatas',
      help: 'Los actos o condiciones que ocasionaron directamente el evento.',
    },
    {
      key: 'root_causes',
      label: 'Causas básicas o raíz',
      help: 'Por qué existían esos actos o condiciones.',
    },
    ...ACTION_SLOTS.flatMap((slot) => [
      { key: `description_${slot}`, label: `Acción ${slot}` },
      { key: `responsible_${slot}`, label: `Responsable ${slot}`, options: people },
      { key: `due_${slot}`, label: `Fecha límite ${slot}`, type: 'date' as const },
    ]),
  ];
}
