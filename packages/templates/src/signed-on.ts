// Día, mes y año de la firma como los piden los contratos oficiales: «a los 5 días del mes de enero».

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

/** De «2026-01-05» a sus tres partes, con los nombres de las variables del Word. */
export function signedOnTexts(
  day: string,
): Readonly<Record<'firma_dia' | 'firma_mes' | 'firma_anio', string>> {
  const [year = '', month = '', date = ''] = day.split('-');
  return {
    firma_dia: String(Number(date)),
    firma_mes: MONTHS[Number(month) - 1] ?? '',
    firma_anio: year,
  };
}
