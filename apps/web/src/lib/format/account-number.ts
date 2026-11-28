// Número de cuenta junto al nombre de la persona (B49): «Ana Pérez · U-0007» en listas y fichas,
// y «U-0007 Ana Pérez» en la auditoría, donde lo primero que se busca es quién actuó.

/** «Ana Pérez · U-0007»; sin número (cuentas de servicio), solo el nombre. */
export function nameWithNumber(name: string, accountNumber: string | null): string {
  return accountNumber === null ? name : `${name} · ${accountNumber}`;
}

/** «U-0007 Ana Pérez»; sin número, solo el nombre. */
export function numberThenName(accountNumber: string | null, name: string): string {
  return accountNumber === null ? name : `${accountNumber} ${name}`;
}
