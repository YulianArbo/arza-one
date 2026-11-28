'use client';

import type { OutputTemplate } from '@arza/contracts';
import { Button, SelectField } from '@arza/ui';
import { Download } from 'lucide-react';
import { useState, type JSX, type SubmitEvent } from 'react';

import { FormError } from '../access/form-alert';
import { SubmitButton } from '../access/submit-button';
import { useDocuments } from '../documents/queries';
import { useDownloadLink } from '../files/queries';
import { TextInput } from '../organization/record-dialog';
import { useCreateOutputFromDocument } from './queries';

// Plantilla maestra desde el Word oficial (B49, decisiones 10 y 11): se elige un documento
// vigente, la plataforma copia su Word en un borrador, Calidad lo descarga, le pone las marcas
// {campo} y lo sube de nuevo con «Editar». El documento oficial no cambia.

/** «Copia de FT-GTH-096 versión 00», para la lista de plantillas. */
export function sourceLabel(template: OutputTemplate): string | null {
  const { source } = template;
  return source === null ? null : `Copia de ${source.code} versión ${source.version_label}`;
}

/** Descarga el Word de la plantilla para ponerle las marcas. */
export function WordDownloadButton({ fileId }: { readonly fileId: string }): JSX.Element {
  const requestLink = useDownloadLink();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setFailed(false);
          requestLink(fileId)
            .then((link) => window.open(link.url, '_self'))
            .catch(() => {
              setFailed(true);
            });
        }}
      >
        <Download aria-hidden="true" />
        Descargar Word
      </Button>
      {failed ? (
        <p role="alert" className="text-xs text-destructive">
          No pudimos preparar la descarga. Intente de nuevo.
        </p>
      ) : null}
    </>
  );
}

function DocumentChoice(props: {
  readonly value: string;
  readonly onChange: (id: string) => void;
}): JSX.Element {
  const [search, setSearch] = useState('');
  const documents = useDocuments(null, search, null);
  const current = (documents.data?.data ?? []).filter((doc) => doc.status === 'current');
  const options = [
    { value: '', label: current.length === 0 ? 'Busque por código o título' : 'Elija uno' },
    ...current.map((doc) => ({ value: doc.id, label: `${doc.code} · ${doc.title}` })),
  ];
  return (
    <>
      <TextInput
        id="plantilla-buscar-documento"
        label="Buscar el documento"
        hint="Escriba al menos dos letras del código o del título, por ejemplo FT-GTH."
        value={search}
        onValue={setSearch}
      />
      <SelectField
        id="plantilla-documento"
        label="Documento vigente"
        value={props.value}
        options={options}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      />
    </>
  );
}

export function FromDocumentForm({ onDone }: { readonly onDone: () => void }): JSX.Element {
  const [documentId, setDocumentId] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const create = useCreateOutputFromDocument(onDone);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const missing =
      documentId === '' ? 'Elija el documento vigente del que sale la plantilla.' : null;
    setProblem(missing);
    if (missing === null) create.execute({ document_id: documentId });
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {problem === null ? null : (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
      {create.error === null ? null : <FormError error={create.error} />}
      <DocumentChoice value={documentId} onChange={setDocumentId} />
      <p className="text-sm text-muted-foreground">
        Se copia el Word de la versión vigente, con su encabezado, logo y pie. Descárguelo, ponga
        las marcas como {'{nombre}'} donde van los datos y súbalo con «Editar».
      </p>
      <SubmitButton label="Crear borrador" pendingLabel="Copiando…" pending={create.pending} />
      {create.dialog}
    </form>
  );
}
