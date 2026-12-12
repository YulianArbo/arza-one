'use client';

import type { EmployeeDetail } from '@arza/contracts';
import type { JSX } from 'react';

import { ImageField } from '../media/image-field';
import { HR_QUERY_ROOT } from './hr-queries';

// Foto del colaborador en la ficha (B51, E3): la pone Talento Humano y es independiente de la foto
// de la cuenta (decisión 17). Sin foto se ven las iniciales.

export function EmployeePhoto(props: {
  readonly employee: EmployeeDetail['employee'];
  readonly editable: boolean;
}): JSX.Element {
  const path = `/v1/hr/employees/${props.employee.id}`;
  return (
    <section aria-labelledby="employee-photo-title" className="flex flex-col gap-3">
      <h2 id="employee-photo-title" className="text-lg font-semibold">
        Foto de la ficha
      </h2>
      <ImageField
        target={{
          uploads: `${path}/photo/uploads`,
          image: `${path}/photo`,
          refresh: [[...HR_QUERY_ROOT, path]],
        }}
        name={props.employee.name}
        hasImage={props.employee.has_photo}
        noun="foto"
        editable={props.editable}
      />
    </section>
  );
}
