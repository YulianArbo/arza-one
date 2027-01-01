// Jerarquías del organigrama (procesos dentro de procesos, cargos que reportan a cargos): nadie
// puede quedar por encima de sí mismo.

/**
 * Si poner `parentId` por encima de `id` cerraría un ciclo. `parentOf` da el superior actual de
 * cada registro, o null en la cabeza.
 */
export function createsCycle(
  id: string,
  parentId: string | null,
  parentOf: ReadonlyMap<string, string | null>,
): boolean {
  const seen = new Set<string>();
  let current = parentId;
  while (current !== null && !seen.has(current)) {
    if (current === id) return true;
    seen.add(current);
    current = parentOf.get(current) ?? null;
  }
  return false;
}

/**
 * Todo lo que está por debajo de `id`, en todos los niveles y sin incluirlo. Un ciclo en los datos
 * no lo detiene: cada registro se visita una sola vez.
 */
export function descendantsOf(
  id: string,
  parentOf: ReadonlyMap<string, string | null>,
): ReadonlySet<string> {
  const childrenOf = new Map<string, string[]>();
  for (const [child, parent] of parentOf) {
    if (parent !== null) childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), child]);
  }
  const found = new Set<string>();
  const queue = [id];
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    for (const child of childrenOf.get(next) ?? []) {
      if (child === id || found.has(child)) continue;
      found.add(child);
      queue.push(child);
    }
  }
  return found;
}
