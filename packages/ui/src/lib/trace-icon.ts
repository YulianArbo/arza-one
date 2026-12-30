/** Mide cada trazo del ícono como 1, para poder dibujarlo sin conocer su largo. */
export function traceIcon(icon: Element | null): void {
  if (icon === null || icon.hasAttribute('data-traced')) return;
  for (const stroke of icon.children) stroke.setAttribute('pathLength', '1');
  icon.setAttribute('data-traced', '');
}
