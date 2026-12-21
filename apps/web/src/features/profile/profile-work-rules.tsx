'use client';

import {
  myWorkRulesSchema,
  saveWorkRulesSettingSchema,
  workRulesSettingSchema,
  type MyWorkRules,
} from '@arza/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDayOf } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { SupportButton } from '../files/support-button';
import { HrActionButton, HrDialogForm } from '../hr/hr-dialog';
import { useHrQuery } from '../hr/hr-queries';
import { usePermissions } from '../session/permissions';

// Reglamento Interno de Trabajo en «Mi perfil» (ajuste del 20/12/2026): la versión vigente que
// escogió Talento humano, su PDF y la confirmación de lectura. Con cada versión nueva se pide
// confirmar otra vez.

export const MY_WORK_RULES_PATH = '/v1/hr/me/work-rules';
const SETTING_PATH = '/v1/hr/work-rules';

/** Talento humano y la Dirección escogen, por su código, cuál documento es el reglamento. */
function ChooseRules(): JSX.Element | null {
  const api = useApiClient();
  const allowed = usePermissions().can('hr.work_rules.manage');
  const setting = useHrQuery(SETTING_PATH, workRulesSettingSchema, allowed);
  if (!allowed || setting.data === undefined) return null;
  const { document, version } = setting.data;
  return (
    <HrDialogForm
      allowed
      label="Escoger el reglamento"
      title="Reglamento interno de trabajo"
      description="Escriba el código del documento en la gestión documental. Todo el personal verá su versión vigente."
      fields={[{ key: 'code', label: 'Código del documento', value: document?.code ?? '' }]}
      schema={saveWorkRulesSettingSchema}
      run={(body, csrfToken) =>
        api.put(SETTING_PATH, { body, csrfToken, ...(version === null ? {} : { version }) })
      }
      submitLabel="Guardar"
    />
  );
}

function ReadingActions(props: {
  readonly rules: MyWorkRules;
  readonly version: NonNullable<MyWorkRules['version']>;
  readonly context: string;
}): JSX.Element {
  const api = useApiClient();
  const { rules, version, context } = props;
  return (
    <div className="flex flex-wrap items-start gap-2">
      {version.pdf_ready ? (
        <SupportButton path={MY_WORK_RULES_PATH} label="Abrir el reglamento" context={context} />
      ) : (
        <span className="text-sm text-muted-foreground">El PDF se está preparando.</span>
      )}
      {rules.acknowledged_at === null ? (
        <HrActionButton
          label="Leí el reglamento"
          pendingLabel="Confirmando…"
          ariaLabel={`Confirmo que leí el reglamento ${context}`}
          run={(csrfToken) =>
            api.post(`${MY_WORK_RULES_PATH}/actions/acknowledge`, { body: {}, csrfToken })
          }
        />
      ) : (
        <span className="text-sm">
          Usted confirmó la lectura el {formatDayOf(rules.acknowledged_at)}.
        </span>
      )}
    </div>
  );
}

function Reading({ rules }: { readonly rules: MyWorkRules }): JSX.Element {
  const { document, version } = rules;
  if (document === null) {
    return <p>Talento humano todavía no ha publicado el reglamento interno de trabajo.</p>;
  }
  if (version === null) {
    return <p>El reglamento {document.code} no tiene una versión vigente por ahora.</p>;
  }
  const context = `${document.code} versión ${version.label}`;
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid gap-2 sm:grid-cols-[max-content_1fr] sm:gap-x-6">
        <dt className="text-muted-foreground">Documento</dt>
        <dd className="font-medium">
          {document.code} · {document.title}
        </dd>
        <dt className="text-muted-foreground">Versión</dt>
        <dd className="font-medium">{version.label}</dd>
        <dt className="text-muted-foreground">Vigente desde</dt>
        <dd className="font-medium">{formatDayOf(version.published_at)}</dd>
      </dl>
      <ReadingActions rules={rules} version={version} context={context} />
    </div>
  );
}

export function ProfileWorkRules(): JSX.Element | null {
  const allowed = usePermissions().can('hr.work_rules.read');
  const query = useHrQuery(MY_WORK_RULES_PATH, myWorkRulesSchema, allowed);
  if (!allowed) return null;
  return (
    <section aria-labelledby="perfil-reglamento">
      <h2 id="perfil-reglamento" className="mb-3 text-lg font-semibold">
        Reglamento interno de trabajo
      </h2>
      <Card>
        <CardHeader>
          <CardTitle>Reglamento vigente</CardTitle>
          <CardDescription>
            Léalo y confirme la lectura. Cuando se publique una versión nueva, aparecerá aquí.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <QueryState query={query} loadingLabel="Cargando el reglamento interno">
            {(rules) => <Reading rules={rules} />}
          </QueryState>
          <div className="mt-4">
            <ChooseRules />
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
