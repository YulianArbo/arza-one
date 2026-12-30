'use client';

import type { VariantProps } from 'class-variance-authority';
import { Check } from 'lucide-react';
import { Slot } from 'radix-ui';
import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type ComponentProps,
  type JSX,
  type PropsWithChildren,
  type ReactNode,
} from 'react';

import { cn } from '../lib/cn.js';
import { useModuleScope, type ActionLook } from '../lib/module-scope.js';
import { traceIcon } from '../lib/trace-icon.js';
import { buttonVariants } from './button-variants.js';

interface ButtonStatus {
  /** La petición está en curso: el botón toma el color de la franja y se llena. */
  readonly pending?: boolean | undefined;
  /** Terminó bien: verde con visto bueno durante un momento. */
  readonly done?: boolean | undefined;
  /** Falló: la franja queda roja; el mensaje lo muestra la pantalla. */
  readonly failed?: boolean | undefined;
  /** La página todavía carga su lógica: no responde, pero no se ve deshabilitado. */
  readonly waking?: boolean | undefined;
}

export type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> &
  ButtonStatus & {
    /** Aplica el estilo del botón a su único hijo, por ejemplo un enlace. */
    asChild?: boolean;
    /** Texto del que salen ícono, movimiento y color; por defecto, el que se ve en el botón. */
    action?: string | undefined;
  };

const DONE_MS = 1400;

/** Cierto durante un momento desde que `on` se cumple. */
function useBriefly(on: boolean): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!on) return undefined;
    const timer = setTimeout(() => {
      setOver(true);
    }, DONE_MS);
    return () => {
      clearTimeout(timer);
      setOver(false);
    };
  }, [on]);
  return on && !over;
}

function statusOf(status: ButtonStatus, celebrating: boolean): string | undefined {
  if (status.pending) return 'busy';
  if (celebrating) return 'done';
  if (status.failed) return 'failed';
  return status.waking ? 'waking' : undefined;
}

function isText(child: ReactNode): child is string | number {
  return typeof child === 'string' || typeof child === 'number';
}

/** El contenido con su ícono: el que ya traía, el de su verbo o el visto bueno al terminar. */
function contentOf(children: ReactNode, look: ActionLook, celebrating: boolean): ReactNode {
  const parts = Children.toArray(children);
  if (celebrating) {
    const kept = parts.filter((part, index) => index > 0 || isText(part));
    return (
      <>
        <Check aria-hidden="true" ref={traceIcon} />
        {kept}
      </>
    );
  }
  if (parts.length === 0 || !parts.every(isText)) return children;
  return (
    <>
      <look.icon aria-hidden="true" />
      {children}
    </>
  );
}

/** El texto visible del botón o de su enlace; si solo hay ícono, su nombre accesible. */
function labelOf(children: ReactNode, name: string | undefined): string {
  const inner = isValidElement<PropsWithChildren>(children) ? children.props.children : children;
  const text = Children.toArray(inner).filter(isText).join('');
  return text === '' ? (name ?? '') : text;
}

/** Un enlace con solo texto también recibe el ícono de su verbo. */
function linkWithIcon(children: ReactNode, look: ActionLook): ReactNode {
  if (!isValidElement<PropsWithChildren>(children)) return children;
  return cloneElement(children, undefined, contentOf(children.props.children, look, false));
}

type StyledProps = Omit<ButtonProps, keyof ButtonStatus | 'action' | 'asChild'>;

/** Botón «Franja»: su ícono, su movimiento y su color salen del verbo. */
function ScopedButton(
  props: StyledProps & {
    readonly look: ActionLook;
    readonly status: ButtonStatus;
    readonly asChild: boolean;
  },
): JSX.Element {
  const { look, status, asChild, className, variant, size, tone, children, ...rest } = props;
  const celebrating = useBriefly(status.done === true);
  const classes = buttonVariants({ variant, size, tone: tone ?? look.tone });
  const shared = {
    'data-motion': look.motion,
    'data-status': statusOf(status, celebrating),
    className: cn(classes, className),
    ...rest,
  };
  if (asChild) {
    return (
      <Slot.Root {...shared}>
        {variant === 'link' ? children : linkWithIcon(children, look)}
      </Slot.Root>
    );
  }
  return (
    <button
      aria-busy={status.pending ? true : undefined}
      {...shared}
      disabled={rest.disabled === true || status.pending === true}
    >
      {variant === 'link' ? children : contentOf(children, look, celebrating)}
    </button>
  );
}

/** Botón de la marca. Los textos van en infinitivo: «Guardar», «Enviar a aprobación» (16.6). */
export function Button({
  asChild = false,
  action,
  pending,
  done,
  failed,
  waking,
  ...props
}: ButtonProps): JSX.Element {
  const scope = useModuleScope();
  if (scope !== null) {
    const label = action ?? labelOf(props.children, props['aria-label']);
    const status = { pending, done, failed, waking };
    return <ScopedButton {...props} {...{ asChild, status }} look={scope.lookFor(label)} />;
  }
  const { className, variant, size, tone, ...rest } = props;
  const Component = asChild ? Slot.Root : 'button';
  return <Component className={cn(buttonVariants({ variant, size, tone }), className)} {...rest} />;
}
