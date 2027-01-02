'use client';

import { publicCertificateSchema, type PublicCertificate } from '@arza/contracts';
import { Alert, AlertDescription, Card, CardContent, LoadingState } from '@arza/ui';
import { useQuery } from '@tanstack/react-query';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDayOf } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { useLinkToken } from '../access/link-token';
import { PublicDocumentButtons } from '../files/public-document-buttons';

// El certificado laboral del personal retirado (B51, decisión 34): la persona abre el enlace de su
// correo personal, sin sesión, y guarda el PDF. La llave va en el cuerpo de cada petición, nunca en
// la dirección.

function Download({ token }: { readonly token: string }): JSX.Element {
  const api = useApiClient();
  return (
    <PublicDocumentButtons
      viewLabel="Ver el certificado"
      downloadLabel="Descargar el certificado"
      fetchDocument={() => api.download('/v1/public/hr/certificates/document', { body: { token } })}
    />
  );
}

function CertificateView(props: {
  readonly certificate: PublicCertificate;
  readonly token: string;
}): JSX.Element {
  const { certificate } = props;
  return (
    <div className="flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={`Certificado laboral ${certificate.code}`}
        eyebrow={`${certificate.company.name} · NIT ${certificate.company.tax_id}`}
      />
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
