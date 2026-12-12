'use client';

import { publicSiteProfileSchema, type PublicSiteProfile } from '@arza/contracts';
import { useQuery } from '@tanstack/react-query';
import { Mail, MapPin, MessageCircle, Phone, type LucideIcon } from 'lucide-react';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { COMPANY, SOCIAL_NETWORKS } from './site-content';

// Datos de la empresa en la vitrina (vitrina inmersiva, E4, 12/2026): llegan de la plataforma
// (Sitio web › Datos de la empresa). Lo que está vacío, o mientras llega, no se muestra.

function usePublicProfile(): PublicSiteProfile | undefined {
  const api = useApiClient();
  const query = useQuery({
    queryKey: ['site', 'profile'],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) =>
      api.get('/v1/public/profile', { schema: publicSiteProfileSchema, signal }),
  });
  return query.data;
}

/** Enlace de WhatsApp con solo los dígitos del número. */
export function whatsappHref(number: string): string {
  return `https://wa.me/${number.replace(/\D/gu, '')}`;
}

function telHref(number: string): string {
  return `tel:${number.replace(/[^\d+]/gu, '')}`;
}

function SocialIcon({ path }: { readonly path: string }): JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4"
    >
      <path d={path} />
    </svg>
  );
}

function socialUrl(profile: PublicSiteProfile, key: (typeof SOCIAL_NETWORKS)[number]['key']) {
  if (key === 'whatsapp') return profile.whatsapp === null ? null : whatsappHref(profile.whatsapp);
  return profile.social[key];
}

/** Redes de la empresa con su perfil registrado; las demás no se muestran. */
export function SocialLinks(): JSX.Element | null {
  const profile = usePublicProfile();
  if (profile === undefined) return null;
  const linked = SOCIAL_NETWORKS.flatMap((network) => {
    const url = socialUrl(profile, network.key);
    return url === null ? [] : [{ ...network, url }];
  });
  if (linked.length === 0) return null;
  return (
    <ul aria-label="Redes sociales" className="flex flex-wrap gap-2">
      {linked.map((network) => (
        <li key={network.key}>
          <a
            href={network.url}
            rel="noopener noreferrer"
            target="_blank"
            className="inline-flex size-11 items-center justify-center rounded-full border text-muted-foreground hover-invert"
          >
            <SocialIcon path={network.icon} />
            <span className="sr-only">{`${network.name} (se abre en otra pestaña)`}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Línea de identificación del pie: solo con los datos registrados. */
export function CompanyLine(): JSX.Element {
  const profile = usePublicProfile();
  const parts = [
    profile?.legal_name ?? COMPANY.legalName,
    profile === undefined || profile.tax_id === null ? null : `NIT ${profile.tax_id}`,
    profile?.address ?? null,
    profile?.email ?? null,
    profile?.phone ?? null,
  ].filter((part): part is string => part !== null);
  return (
    <p>
      © {new Date().getFullYear()} {parts.join(' · ')}
    </p>
  );
}

interface ContactItem {
  readonly label: string;
  readonly value: string;
  readonly href: string | null;
  readonly icon: LucideIcon;
}

function contactItems(profile: PublicSiteProfile): ContactItem[] {
  const items: (ContactItem | null)[] = [
    profile.phone === null
      ? null
      : { label: 'Teléfono', value: profile.phone, href: telHref(profile.phone), icon: Phone },
    profile.whatsapp === null
      ? null
      : {
          label: 'WhatsApp',
          value: profile.whatsapp,
          href: whatsappHref(profile.whatsapp),
          icon: MessageCircle,
        },
    profile.email === null
      ? null
      : { label: 'Correo', value: profile.email, href: `mailto:${profile.email}`, icon: Mail },
    profile.address === null
      ? null
      : { label: 'Oficina', value: profile.address, href: null, icon: MapPin },
  ];
  return items.filter((item): item is ContactItem => item !== null);
}

function ContactValue({ item }: { readonly item: ContactItem }): JSX.Element {
  if (item.href === null) return <dd className="font-medium break-words">{item.value}</dd>;
  const external = item.href.startsWith('https://');
  return (
    <dd className="font-medium break-words">
      <a
        href={item.href}
        className="site-link inline-flex min-h-11 items-center"
        {...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
      >
        {item.value}
        {external ? <span className="sr-only"> (se abre en otra pestaña)</span> : null}
      </a>
    </dd>
  );
}

/** Horario y medios de contacto registrados; sin ninguno, no se muestra nada. */
export function ContactDetails(): JSX.Element | null {
  const profile = usePublicProfile();
  if (profile === undefined) return null;
  const items = contactItems(profile);
  return (
    <div className="flex flex-col gap-6">
      {profile.hours === null ? null : (
        <p className="text-lg text-muted-foreground">Atención: {profile.hours}</p>
      )}
      {items.length === 0 ? null : (
        <dl className="flex flex-col divide-y border-y">
          {items.map((item) => (
            <div key={item.label} className="flex items-start gap-4 py-3">
              <item.icon aria-hidden="true" className="mt-3 size-5 shrink-0 text-primary" />
              <div className="flex min-w-0 flex-col">
                <dt className="pt-2 text-sm text-muted-foreground">{item.label}</dt>
                <ContactValue item={item} />
              </div>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
