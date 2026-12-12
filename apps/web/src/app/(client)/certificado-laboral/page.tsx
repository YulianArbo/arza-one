import type { Metadata } from 'next';
import type { JSX } from 'react';

import { ClientCertificate } from '../../../features/client-certificate/client-certificate';

export const metadata: Metadata = { title: 'Certificado laboral' };

export default function ClientCertificatePage(): JSX.Element {
  return <ClientCertificate />;
}
