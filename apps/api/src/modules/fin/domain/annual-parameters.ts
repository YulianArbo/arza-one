// Valores que cambian cada 1 de enero (B52, etapa 5): desde el 15 de diciembre se recuerda cargar
// los del año siguiente y, durante enero, los del año que empezó.

/** El 1 de enero que se debe tener listo en esa fecha (AAAA-MM-DD), o nada fuera de temporada. */
export function annualStart(today: string): string | null {
  const year = Number(today.slice(0, 4));
  if (today >= `${String(year)}-12-15`) return `${String(year + 1)}-01-01`;
  return today < `${String(year)}-02-01` ? `${String(year)}-01-01` : null;
}
