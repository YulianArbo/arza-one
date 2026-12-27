// Registros que lleva otro módulo con datos personales o salario (B51 y B52): no aparecen en los
// listados generales de formatos ni de archivos, y solo se llenan con su Word oficial publicado.
// Los entrega el módulo dueño con su propio permiso.

export const PRIVATE_FORM_ENTITIES = [
  'hr_employee_certificate',
  'hr_contract',
  'hr_contract_amendment',
] as const;
export type PrivateFormEntity = (typeof PRIVATE_FORM_ENTITIES)[number];

export function isPrivateFormEntity(type: string | null): type is PrivateFormEntity {
  return PRIVATE_FORM_ENTITIES.some((entity) => entity === type);
}
