'use client';

import { requestEmployeeChangeSchema } from '@arza/contracts';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { useCatalog } from '../organization/queries';
import { ACCOUNT_TYPE_LABELS } from '../parties/labels';
import { HrDialogForm, optionsOf } from './hr-dialog';
import type { HrField } from './hr-form';

// Pedir un cambio de dato protegido desde «Mi perfil» (B51, E5.2): el valor nuevo, el motivo y el
// soporte en PDF. Talento Humano lo revisa y, al aprobarlo, el dato queda actualizado.

const UPLOAD_PATH = '/v1/hr/me/file/uploads';
const REASON: HrField = { key: 'reason', label: 'Motivo de la solicitud' };

/** Opciones activas del catálogo; el formulario agrega «Seleccione…». */
function useCatalogOptions(key: string) {
  const items = useCatalog(key).data?.items ?? [];
  return items.filter((item) => item.is_active).map(({ code, label }) => ({ value: code, label }));
}

interface ChangeForm {
  readonly field: 'name' | 'identification' | 'bank_account';
  readonly label: string;
  readonly description: string;
  readonly support: string;
  readonly fields: readonly HrField[];
}

function RequestDialog(props: { readonly path: string; readonly form: ChangeForm }): JSX.Element {
  const api = useApiClient();
  const { form } = props;
  return (
    <HrDialogForm
      allowed
      variant="outline"
      label={form.label}
      title={form.label}
      description={form.description}
      fields={[...form.fields, REASON]}
      attachment={{
        key: 'support_file_id',
        label: form.support,
        accept: 'application/pdf',
        uploadPath: UPLOAD_PATH,
      }}
      schema={requestEmployeeChangeSchema}
      prepare={({ reason, ...value }) => ({ value: { field: form.field, ...value }, reason })}
      run={(body, csrfToken) => api.post(props.path, { body, csrfToken })}
      submitLabel="Radicar solicitud"
    />
  );
}

type Options = NonNullable<HrField['options']>;

function changeForms(types: Options, banks: Options): ChangeForm[] {
  return [
    {
      field: 'name',
      label: 'Cambiar mi nombre',
      description: 'Escriba el nombre como aparece en su documento de identidad.',
      support: 'Documento de identidad o soporte del cambio, en PDF',
      fields: [
        { key: 'first_name', label: 'Nombres' },
        { key: 'last_name', label: 'Apellidos' },
      ],
    },
    {
      field: 'identification',
      label: 'Cambiar mi identificación',
      description: 'Escriba el número sin puntos ni guiones.',
      support: 'Documento de identidad, en PDF',
      fields: [
        { key: 'id_type', label: 'Tipo de documento', options: types },
        { key: 'id_number', label: 'Número de documento' },
      ],
    },
    {
      field: 'bank_account',
      label: 'Cambiar mi cuenta de nómina',
      description:
        'La cuenta nueva se usa para pagos solo cuando Talento Humano aprueba la solicitud y Finanzas verifica la cuenta.',
      support: 'Certificación bancaria, en PDF',
      fields: [
        { key: 'bank', label: 'Banco', options: banks },
        {
          key: 'account_type',
          label: 'Tipo de cuenta',
          options: optionsOf(ACCOUNT_TYPE_LABELS),
        },
        { key: 'account_number', label: 'Número de la cuenta' },
      ],
    },
  ];
}

export function RequestChanges({ path }: { readonly path: string }): JSX.Element {
  const types = useCatalogOptions('identification_types');
  const banks = useCatalogOptions('banks');
  const forms = changeForms(types, banks);
  return (
    <div className="flex flex-wrap gap-2">
      {forms.map((form) => (
        <RequestDialog key={form.field} path={path} form={form} />
      ))}
    </div>
  );
}
