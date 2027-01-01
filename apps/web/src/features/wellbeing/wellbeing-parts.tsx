'use client';

import {
  BOARD_POST_KINDS,
  COURSE_ENROLLMENT_MODES,
  COURSE_MODALITIES,
  downloadLinkResponseSchema,
  type BoardPostKind,
  type CourseOffer,
  type OpenCourse,
} from '@arza/contracts';
import { Badge, Button, FactList } from '@arza/ui';
import { useQuery } from '@tanstack/react-query';
import { CalendarHeart, Gift, Info, Megaphone, type LucideIcon } from 'lucide-react';
import Image from 'next/image';
import { createElement, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { ActionIcon } from '../../lib/ui/action-icon';
import { formatPesos } from '../crm/labels';
import { useObjectUrl } from '../files/file-preview';
import { useSession } from '../session/session-provider';

// Piezas de Bienestar y formación (B53) que usan el colaborador y Talento Humano.

export const MY_WELLBEING = '/v1/hr/me/wellbeing';

const KIND_LOOK: Readonly<Record<BoardPostKind, { icon: LucideIcon; module: string }>> = {
  activity: { icon: CalendarHeart, module: 'bienestar' },
  benefit: { icon: Gift, module: 'cartelera-beneficio' },
  notice: { icon: Info, module: 'cartelera-aviso' },
  campaign: { icon: Megaphone, module: 'cartelera-campana' },
};

/** Franja de una publicación: el color sale de su clase, siempre con ícono y texto. */
export function KindStrip({ kind }: { readonly kind: BoardPostKind }): JSX.Element {
  const { icon, module } = KIND_LOOK[kind];
  return (
    <div data-module={module}>
      <p className="arza-stage grid-flow-col justify-start gap-2 px-4 py-3 text-sm font-semibold">
        {createElement(icon, { 'aria-hidden': true, className: 'size-5' })}
        {BOARD_POST_KINDS[kind]}
      </p>
    </div>
  );
}

/** «1,5 horas». */
export function hoursText(hours: number): string {
  return `${String(hours).replace('.', ',')} ${hours === 1 ? 'hora' : 'horas'}`;
}

/** «Quedan 3 de 10», «Sin cupos» o «Sin límite». */
export function seatsText(left: number | null, seats: number | null): string {
  if (left === null || seats === null) return 'Sin límite';
  if (left === 0) return 'Sin cupos';
  return `${left === 1 ? 'Queda' : 'Quedan'} ${String(left)} de ${String(seats)}`;
}

/** Enlace a otro sitio; se abre en otra pestaña y no lleva datos de la persona. */
export function OutsideLink(props: {
  readonly href: string;
  readonly label: string;
  readonly context: string;
}): JSX.Element {
  const { href, label, context } = props;
  return (
    <Button asChild size="sm" variant="outline">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${label}: ${context}, se abre en otra pestaña`}
      >
        <ActionIcon label={label} />
        {label}
      </a>
    </Button>
  );
}

/** Imagen de una publicación. Se pide una vez por visita: cada enlace queda registrado. */
export function PostImage({ path }: { readonly path: string }): JSX.Element | null {
  const api = useApiClient();
  const { session } = useSession();
  const image = useQuery({
    queryKey: ['images', path],
    queryFn: async () => {
      const link = await api.post(`${path}/download-link`, {
        body: {},
        csrfToken: session.csrf_token,
        schema: downloadLinkResponseSchema,
      });
      return api.fetchFile(link.url);
    },
    staleTime: Infinity,
    retry: false,
  });
  const url = useObjectUrl(image.data);
  if (url === null) return null;
  // Decorativa: lo que dice la publicación va en su título y su texto.
  return (
    <Image
      src={url}
      alt=""
      width={640}
      height={360}
      unoptimized
      className="max-h-56 w-full object-cover"
    />
  );
}

type AnyCourse = OpenCourse | CourseOffer;

/** «Del 05/01/2027 al 30/01/2027», una sola fecha o «Por definir». */
function datesText({ starts_on: from, ends_on: to }: AnyCourse): string {
  if (from !== null && to !== null) return `Del ${formatDate(from)} al ${formatDate(to)}`;
  if (from !== null) return `Desde el ${formatDate(from)}`;
  return to === null ? 'Por definir' : `Hasta el ${formatDate(to)}`;
}

/** «Entidad · Virtual · 20 horas». */
export function courseSummary(course: AnyCourse): string {
  const { partner, modality, hours } = course;
  return `${partner.name} · ${COURSE_MODALITIES[modality]} · ${hoursText(hours)}`;
}

export function CourseFacts(props: {
  readonly course: AnyCourse;
  readonly seats: string;
}): JSX.Element {
  const { course, seats } = props;
  return (
    <>
      <p className="max-w-[90ch] whitespace-pre-line">{course.description}</p>
      <FactList
        facts={[
          { label: 'Fechas', value: datesText(course) },
          { label: 'Horario', value: course.schedule },
          {
            label: 'Inscripciones hasta',
            value:
              course.enroll_until === null ? 'Sin fecha límite' : formatDate(course.enroll_until),
          },
          { label: 'Cupos', value: seats },
          {
            label: 'Costo',
            value: Number(course.cost) === 0 ? 'Gratis' : formatPesos(course.cost),
          },
          { label: 'Certificado', value: course.gives_certificate ? 'Sí' : 'No' },
          { label: 'Inscripción', value: COURSE_ENROLLMENT_MODES[course.enrollment_mode] },
          {
            label: 'Dentro de la jornada',
            value: course.within_working_hours ? 'Sí' : 'No',
          },
        ]}
      />
      {course.under_agreement ? (
        <p>
          <Badge tone="info">En convenio</Badge>
        </p>
      ) : null}
    </>
  );
}
