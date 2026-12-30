'use client';

import { QUOTE_TIMEFRAMES, SITE_FORMS, SITE_SERVICES, type Submission } from '@arza/contracts';
import { Badge, EmptyState, FactList, type Fact } from '@arza/ui';
import { Inbox, MailX } from 'lucide-react';
import type { JSX } from 'react';

import { OpenRecord } from '../../components/record-parts';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { useSubmissions, useUnsubscribes } from './queries';

// Sitio web › Formularios recibidos (B41, decisión 7): cada mensaje de contacto o solicitud de
// cotización, con el prospecto que creó en Comercial y la versión del aviso que aceptó la persona.
// Abajo, las bajas de comunicaciones comerciales (decisión 9).

function labelOf(dictionary: Readonly<Record<string, string>>, code: string | null): string | null {
  if (code === null) return null;
  return dictionary[code] ?? code;
}

function submissionFacts(item: Submission): Fact[] {
  const service = labelOf(SITE_SERVICES, item.service);
  const timeframe = labelOf(QUOTE_TIMEFRAMES, item.timeframe);
  const facts: Fact[] = [{ label: 'Correo', value: item.email }];
  if (item.phone !== null) facts.push({ label: 'Teléfono', value: item.phone });
  if (service !== null) facts.push({ label: 'Servicio', value: service });
  if (timeframe !== null) facts.push({ label: 'Para cuándo', value: timeframe });
  facts.push(
    { label: 'Aviso aceptado', value: `Versión ${String(item.notice_version)}` },
    {
      label: 'Acuse de recibo',
      value: item.ack_sent_at === null ? 'Acuse pendiente' : 'Acuse enviado',
    },
  );
  return facts;
}

function submissionRow(item: Submission): HrRow {
  const company = item.company === null ? '' : `${item.company} · `;
  return {
    code: item.code,
    title: item.name,
    detail: `${company}Recibido el ${formatDateTime(item.received_at)}`,
    status: (
      <Badge tone={item.form_key === 'quote' ? 'info' : 'neutral'}>
        {SITE_FORMS[item.form_key]}
      </Badge>
    ),
    content: (
      <>
        <p className="max-w-[90ch] whitespace-pre-line">{item.detail}</p>
        <FactList facts={submissionFacts(item)} />
        {item.lead === null ? null : (
          <RowActions>
            <OpenRecord
              href={`/app/comercial/prospectos/${item.lead.id}`}
              label={`Ver el prospecto ${item.lead.code}`}
            />
          </RowActions>
        )}
      </>
    ),
  };
}

function Unsubscribes(): JSX.Element {
  const query = useUnsubscribes();
  return (
    <HrBlock id="bajas" title="Bajas de comunicaciones comerciales">
      <QueryState query={query} loadingLabel="Cargando las bajas">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              icon={<MailX aria-hidden="true" />}
              title="Nadie se ha dado de baja"
              description="Cuando alguien use el enlace del correo, aparecerá aquí y no recibirá comunicaciones comerciales."
            />
          ) : (
            <HrRows
              label="Correos dados de baja"
              items={data.data}
              empty=""
              keyOf={(row) => row.id}
              rowOf={(row) => ({
                title: row.email,
                detail: formatDateTime(row.unsubscribed_at),
              })}
            />
          )
        }
      </QueryState>
    </HrBlock>
  );
}

export function SubmissionsPanel(): JSX.Element {
  const query = useSubmissions();
  return (
    <div className="flex flex-col gap-8">
      <QueryState query={query} loadingLabel="Cargando los formularios">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              icon={<Inbox aria-hidden="true" />}
              title="Todavía no llegan formularios"
              description="Los mensajes de contacto y las solicitudes de cotización del sitio aparecerán aquí."
            />
          ) : (
            <HrRows
              label="Formularios recibidos"
              items={data.data}
              empty=""
              keyOf={(item) => item.id}
              rowOf={submissionRow}
            />
          )
        }
      </QueryState>
      <Unsubscribes />
    </div>
  );
}
