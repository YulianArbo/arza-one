import type { WorkCalendar } from '@arza/contracts';

// Reglas por país de la vitrina (12/2026): festivos, normas y plazos van aquí como datos; un país
// nuevo se agrega con los suyos. El calendario del ejemplo lo calcula la misma función de días
// hábiles de la plataforma (@arza/contracts).

export interface CountryRules {
  readonly name: string;
  readonly calendar: WorkCalendar;
  /** Ejemplo de plazo: una petición radicada en `filed` con `days` días hábiles. */
  readonly example: {
    readonly month: string;
    readonly filed: string;
    readonly days: number;
    readonly text: string;
    readonly note: string;
  };
  readonly dataLaw: string;
  readonly requestLaw: string;
  readonly terms: readonly { readonly label: string; readonly days: number }[];
}

export const COLOMBIA: CountryRules = {
  name: 'Colombia',
  calendar: {
    workdays: new Set([1, 2, 3, 4, 5]),
    holidays: new Set(['2027-01-01', '2027-01-11']),
  },
  example: {
    month: '2027-01',
    filed: '2027-01-04',
    days: 15,
    text: 'Ejemplo en Colombia: una petición radicada el lunes 4 de enero vence el 26. El sistema salta los fines de semana y el festivo de Reyes, que en 2027 se corre al lunes 11.',
    note: 'Ejemplo con el calendario de enero de 2027',
  },
  dataLaw: 'Ley 1581 de 2012',
  requestLaw: 'Ley 1755 de 2015',
  terms: [
    { label: 'Documentos e información', days: 10 },
    { label: 'Peticiones, quejas y reclamos', days: 15 },
    { label: 'Consultas', days: 30 },
  ],
};
