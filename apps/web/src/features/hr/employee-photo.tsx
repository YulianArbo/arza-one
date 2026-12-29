'use client';

import type { EmployeeDetail } from '@arza/contracts';
import { Avatar } from '@arza/ui';
import type { JSX } from 'react';

import { ImageActions, ImageHelp, ImageStatus, useImageField } from '../media/image-field';
import { useImageUrl } from '../media/media-queries';
import { HR_QUERY_ROOT } from './hr-queries';

// Foto del colaborador en la ficha (B51, E3): la pone Talento Humano y es independiente de la foto
// de la cuenta (decisión 17). Sin foto se ven las iniciales. Desde el 28/12/2026 va en el encabezado
// de color, con sus botones; la ayuda queda debajo.

interface EmployeePhotoParts {
  /** Foto o iniciales. */
  readonly media: JSX.Element;
  /** «Elegir foto» y «Quitar», solo para Talento Humano. */
  readonly actions: JSX.Element | null;
  /** Ayuda, avance de la subida y errores. */
  readonly notes: JSX.Element;
}

export function useEmployeePhoto(props: {
  readonly employee: EmployeeDetail['employee'];
  readonly editable: boolean;
}): EmployeePhotoParts {
  const { id, name, has_photo: hasImage } = props.employee;
  const path = `/v1/hr/employees/${id}`;
  const image = `${path}/photo`;
  const src = useImageUrl(hasImage ? image : null);
  const state = useImageField({
    uploads: `${image}/uploads`,
    image,
    refresh: [[...HR_QUERY_ROOT, path]],
  });
  const shared = { noun: 'foto', hasImage, editable: props.editable, state } as const;
  const confirm = {
    title: `Quitar la foto de ${name}`,
    description: 'La ficha vuelve a mostrar las iniciales. Puede elegir otra foto cuando quiera.',
  };
  return {
    media: <Avatar name={name} src={src} size="lg" />,
    actions: props.editable ? <ImageActions {...shared} confirm={confirm} /> : null,
    notes: (
      <section aria-label="Foto de la ficha" className="flex flex-col gap-2">
        <p className="text-[0.8125rem] text-muted-foreground">
          <ImageHelp {...shared} />
        </p>
        <ImageStatus {...shared} />
      </section>
    ),
  };
}
