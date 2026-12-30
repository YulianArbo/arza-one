'use client';

import { Button } from '@arza/ui';
import type { JSX } from 'react';

import { useHydrated } from '../../lib/hydration/use-hydrated';
import { ActionIcon } from '../../lib/ui/action-icon';

interface SubmitButtonProps {
  readonly label: string;
  readonly pendingLabel: string;
  /** La petición está en curso. */
  readonly pending: boolean;
  /** Ya terminó bien y la pantalla va a cambiar: no se envía dos veces. */
  readonly done?: boolean;
  /** Aún falta algo para poder enviar. */
  readonly disabled?: boolean;
  /** El envío falló; el mensaje lo muestra el formulario. */
  readonly failed?: boolean;
  readonly className?: string;
}

/** Botón de enviar un formulario; espera a que la página cargue su lógica (useHydrated). */
export function SubmitButton({
  label,
  pendingLabel,
  pending,
  done = false,
  disabled = false,
  failed = false,
  className,
}: SubmitButtonProps): JSX.Element {
  const hydrated = useHydrated();
  return (
    <Button
      type="submit"
      className={className}
      action={label}
      pending={pending}
      done={done}
      failed={failed}
      waking={!hydrated}
      disabled={!hydrated || pending || done || disabled}
    >
      {pending ? null : <ActionIcon label={label} />}
      {pending ? pendingLabel : label}
    </Button>
  );
}
