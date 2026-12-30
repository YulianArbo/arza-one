'use client';

import { publicCertificateSchema, type PublicCertificate } from '@arza/contracts';
import { Alert, AlertDescription, Button, Card, CardContent, LoadingState } from '@arza/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDayOf } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { useLinkToken } from '../access/link-token';
import { save } from '../reports/save-file';

// El certificado laboral del personal retirado (B51, decisión 34): la persona abre el enlace de su
// correo personal, sin sesión, y guarda el PDF. La llave va en el cuerpo de cada petición, nunca en
// la dirección.

function Download({ token }: { readonly token: string }): JSX.Element {
  const api = useApiClient();
  const download = useMutation({
    mutationFn: () => api.download('/v1/public/hr/certificates/document', { body: { token } }),
    onSuccess: save,
  });
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        className="self-start"
        action="Descargar el certificado"
        pending={download.isPending}
        failed={download.isError}
        disabled={download.isPending}
        onClick={() => {
          download.mutate();
        }}
      >
        {download.isPending ? 'Preparando…' : 'Descargar el certificado'}
      </Button>
      {download.isError ? <FormError error={download.error} /> : null}
    </div>
  );
}

function CertificateView(props: {
  readonly certificate: PublicCertificate;
  readonly token: string;
}): JSX.Element {
  const { certificate } = props;
  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">
          {certificate.company.name} · NIT {certificate.company.tax_id}
        </p>
        <h1 className="text-2xl font-semibold">Certificado laboral {certificate.code}</h1>
      </header>
      <Card>
        <CardContent className="flex flex-col gap-3 pt-4 text-sm">
          <p>
            El enlace vale hasta el {formatDayOf(certificate.expires_at)}. Después, pida uno nuevo a
            Talento Humano.
          </p>
          <Download token={props.token} />
        </CardContent>
      </Card>
    </div>
  );
}

function Loaded({ token }: { readonly token: string }): JSX.Element {
  const api = useApiClient();
  const certificate = useQuery({
    queryKey: ['certificado-laboral', 'enlace'],
    queryFn: () =>
      api.post('/v1/public/hr/certificates/open', {
        body: { token },
        schema: publicCertificateSchema,
      }),
    retry: false,
  });
  if (certificate.isPending) return <LoadingState label="Cargando el certificado" />;
  if (certificate.isError) {
    return (
      <div className="w-full max-w-xl">
        <FormError error={certificate.error} />
      </div>
    );
  }
  return <CertificateView certificate={certificate.data} token={token} />;
}

/** La pantalla del enlace: lee la llave del correo y ofrece el PDF. */
export function ClientCertificate(): JSX.Element {
  const token = useLinkToken();
  if (token === undefined) return <LoadingState label="Abriendo el enlace" />;
  if (token === null) {
    return (
      <Alert tone="warning" className="max-w-xl">
        <AlertDescription>
          El enlace no está completo. Ábralo tal como llegó en el correo o pida uno nuevo a Talento
          Humano.
        </AlertDescription>
      </Alert>
    );
  }
  return <Loaded token={token} />;
}
