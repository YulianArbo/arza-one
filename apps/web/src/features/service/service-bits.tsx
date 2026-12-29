// Piezas comunes de las pantallas de la mesa de ayuda (B28).

/** 1.5 → «1,5 h». */
export function hoursText(value: number): string {
  return `${String(value).replace('.', ',')} h`;
}
