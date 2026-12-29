export const ID = (n: number): string =>
  `01999a00-0000-7000-8000-0000000fe${String(n).padStart(3, '0')}`;
export const LEADER = { id: ID(1), name: 'Líder de Talento' };
