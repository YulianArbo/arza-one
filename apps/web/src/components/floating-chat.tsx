'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  TextareaField,
  cn,
} from '@arza/ui';
import { GripHorizontal, MessageCircle, Move, Send } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  type SubmitEvent,
} from 'react';

import { FormError } from '../features/access/form-alert';
import { useDraggable, type Draggable, type Point } from './use-draggable';

// Ventana flotante tipo chat (B49, E7): la usan el asistente interno y el chat público del sitio. No
// bloquea la pantalla: la persona puede seguir trabajando con la ventana abierta, moverla y, en
// escritorio, cambiarle el tamaño (12/2026).

const MIN_QUESTION = 5;

/** Posición fija elegida al arrastrar; anula la esquina de partida. */
function placedAt(point: Point | null): CSSProperties | undefined {
  if (point === null) return undefined;
  return { left: point.x, top: point.y, right: 'auto', bottom: 'auto' };
}

/** La ventana abre junto al botón: en su mismo lado y hacia donde haya más espacio. */
function beside(button: Point | null): CSSProperties | undefined {
  if (button === null) return undefined;
  const left = button.x < window.innerWidth / 2;
  const top = button.y < window.innerHeight / 2;
  return {
    left: left ? '1rem' : 'auto',
    right: left ? 'auto' : '1rem',
    top: top ? '5.5rem' : 'auto',
    bottom: top ? 'auto' : '5.5rem',
  };
}

/** Las cuatro esquinas, en orden: mover sin arrastrar, para quien no puede hacerlo. */
function nextCorner(current: Point | null): Point {
  const { innerWidth: right, innerHeight: bottom } = window;
  if (current === null) return { x: 0, y: bottom };
  const onRight = current.x > right / 2;
  const onBottom = current.y > bottom / 2;
  if (onRight) return { x: onBottom ? 0 : right, y: bottom };
  return { x: onBottom ? 0 : right, y: 0 };
}

function MoveBar(props: { readonly panel: Draggable; readonly onCorner: () => void }): JSX.Element {
  return (
    <div className="flex items-center gap-1 pr-8">
      <div
        aria-hidden="true"
        onPointerDown={props.panel.onPointerDown}
        className="flex h-6 flex-1 cursor-grab touch-none items-center justify-center rounded-md hover:bg-muted active:cursor-grabbing"
      >
        <GripHorizontal className="size-4 text-muted-foreground" />
      </div>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-7"
        aria-label="Mover a otra esquina"
        title="Mover a otra esquina"
        onClick={props.onCorner}
      >
        <Move aria-hidden="true" />
      </Button>
    </div>
  );
}

/** El botón que abre la ventana. Recibe de `DialogTrigger` lo que falta: abrir y sus atributos. */
function ChatButton({
  place,
  face,
  label,
  onClick,
  ...trigger
}: ComponentProps<typeof Button> & {
  readonly place: Draggable;
  readonly face: ReactNode;
  readonly label: string;
}): JSX.Element {
  return (
    <Button
      {...trigger}
      size="icon"
      style={placedAt(place.position)}
      className={cn(
        'fixed right-4 bottom-4 z-40 cursor-grab touch-none rounded-full shadow-md active:cursor-grabbing',
        face === undefined
          ? 'size-12'
          : 'size-16 overflow-hidden border-2 border-white bg-brand-navy p-0 hover:bg-brand-navy sm:size-20',
      )}
      aria-label={label}
      title="Arrástreme a donde prefiera"
      onPointerDown={place.onPointerDown}
      onKeyDown={place.onKeyDown}
      onClick={(event) => {
        place.onClick(event);
        if (!event.defaultPrevented) onClick?.(event);
      }}
    >
      {face ?? <MessageCircle aria-hidden="true" />}
    </Button>
  );
}

interface FloatingChatProps {
  readonly title: string;
  readonly description: string;
  readonly labels: { readonly open: string; readonly close: string };
  /** Dibujo del botón; sin él, el globo de conversación. */
  readonly face?: ReactNode;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly children: ReactNode;
}

function ChatWindow(props: FloatingChatProps & { readonly button: Draggable }): JSX.Element {
  const { button } = props;
  const content = useRef<HTMLDivElement>(null);
  const panel = useDraggable(content);
  return (
    <DialogContent
      ref={content}
      style={placedAt(panel.position) ?? beside(button.position)}
      className={cn(
        'top-auto right-4 left-auto z-40 h-[min(38rem,calc(100dvh-7.5rem))] min-h-72 min-w-72 translate-x-0 translate-y-0 overflow-hidden sm:max-w-md sm:resize',
        props.face === undefined ? 'bottom-20' : 'bottom-22 sm:bottom-26',
      )}
      bodyClassName="flex flex-col gap-3 p-4"
      onInteractOutside={(event) => {
        event.preventDefault();
      }}
    >
      <MoveBar
        panel={panel}
        onCorner={() => {
          panel.moveTo(null);
          button.moveTo(nextCorner(button.position));
        }}
      />
      <DialogTitle className="pr-8">{props.title}</DialogTitle>
      <DialogDescription className="text-xs">{props.description}</DialogDescription>
      {props.children}
    </DialogContent>
  );
}

export function FloatingChat(props: FloatingChatProps): JSX.Element {
  const trigger = useRef<HTMLButtonElement>(null);
  const button = useDraggable(trigger);
  const label = props.open ? props.labels.close : props.labels.open;
  return (
    <Dialog modal={false} open={props.open} onOpenChange={props.onOpenChange}>
      <DialogTrigger asChild>
        <ChatButton ref={trigger} place={button} face={props.face} label={label} />
      </DialogTrigger>
      <ChatWindow {...props} button={button} />
    </Dialog>
  );
}

interface ChatTurn {
  readonly id: string;
  readonly question: string;
  readonly answer: ReactNode;
}

/** La conversación; al llegar una respuesta muestra su comienzo. */
export function ChatLog(props: {
  readonly turns: readonly ChatTurn[];
  readonly empty: string;
}): JSX.Element {
  const { turns } = props;
  const last = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const log = last.current?.closest('[role=log]');
    if (log !== undefined && log !== null) log.scrollTop = last.current?.offsetTop ?? 0;
  }, [turns.length]);
  return (
    <div role="log" aria-label="Conversación" className="relative min-h-0 flex-1 overflow-y-auto">
      {turns.length === 0 ? <p className="text-sm text-muted-foreground">{props.empty}</p> : null}
      <ul className="flex flex-col gap-4">
        {turns.map((turn, index) => (
          <li
            key={turn.id}
            ref={index === turns.length - 1 ? last : null}
            className="flex flex-col gap-2"
          >
            <p className="ml-8 self-end rounded-lg bg-muted px-3 py-2 text-sm break-words whitespace-pre-wrap">
              <span className="sr-only">Usted preguntó: </span>
              {turn.question}
            </p>
            {turn.answer}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Intro envía, como en cualquier chat; con Mayúsculas agrega una línea. */
function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>): void {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
  event.preventDefault();
  if (!event.currentTarget.readOnly) event.currentTarget.form?.requestSubmit();
}

/** El campo para preguntar. Quien lo usa borra el texto cuando llega la respuesta. */
export function ChatInput(props: {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onAsk: (question: string) => void;
  readonly pending: boolean;
  readonly error: unknown;
  readonly maxLength: number;
}): JSX.Element {
  const [short, setShort] = useState(false);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const question = props.value.trim();
    setShort(question.length < MIN_QUESTION);
    if (question.length >= MIN_QUESTION) props.onAsk(question);
  };
  return (
    <form className="flex flex-col gap-2" onSubmit={submit} noValidate>
      {props.error === null ? null : <FormError error={props.error} />}
      <TextareaField
        id="chat-pregunta"
        label="Escriba su pregunta"
        rows={2}
        value={props.value}
        maxLength={props.maxLength}
        readOnly={props.pending}
        error={short ? 'Escriba una pregunta de al menos cinco letras.' : null}
        onKeyDown={sendOnEnter}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
      <Button type="submit" disabled={props.pending} className="self-end">
        <Send aria-hidden="true" /> {props.pending ? 'Buscando…' : 'Enviar'}
      </Button>
    </form>
  );
}
