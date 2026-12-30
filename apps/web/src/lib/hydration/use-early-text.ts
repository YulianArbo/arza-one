'use client';

import { useEffect, useEffectEvent, useRef, type RefObject } from 'react';

/**
 * Recoge lo que ya tiene el campo cuando la página termina de cargar: lo que la persona escribió
 * antes o lo que llenó su gestor de contraseñas. Sin esto se veía, pero el formulario no lo recibía
 * y lo borraba al enviar. El valor va solo al estado del formulario, como si se acabara de escribir.
 */
export function useEarlyText(
  value: string,
  onText: (text: string) => void,
): RefObject<HTMLInputElement | null> {
  const ref = useRef<HTMLInputElement>(null);
  const collect = useEffectEvent(() => {
    const text = ref.current?.value ?? '';
    if (text !== value) onText(text);
  });
  useEffect(() => {
    collect();
  }, []);
  return ref;
}
