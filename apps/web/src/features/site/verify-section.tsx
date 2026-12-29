'use client';

import { VERIFICATION_RESULTS, type VerifyDocumentResponse } from '@arza/contracts';
import type { JSX, SubmitEvent } from 'react';

import { useHydrated } from '../../lib/hydration/use-hydrated';
import { formatDateTime } from '../../lib/format/date-time';
import { FormError } from '../access/form-alert';
import { VerifyFields, useVerifyForm, type VerifyForm } from '../verification/verify-document';
import { cssVars } from './css-vars';
import { GoIcon, SiteIcon } from './site-icons';
import { OldAnchors, SiteTitle, siteButton } from './site-sections';

// «Verifique un documento firmado» en la portada (vitrina «Retícula viva», 12/2026), con la misma
// verificación pública de /verificar. «El archivo no cambió» solo se marca si se cargó el PDF y su
// huella coincide; se dice cuántas firmas hay, nunca de quién.

const NOT_FOUND =
  'No encontramos ese código. Revíselo completo, con guiones, como aparece al pie del documento.';
const FILE_NOT_FOUND =
  'Ese archivo no corresponde a un documento firmado en ARZA ONE. Revise que sea el PDF que recibió, sin cambios.';

type VerifiedDocument = NonNullable<VerifyDocumentResponse['document']>;

interface Check {
  readonly label: string;
  readonly detail: string;
  readonly ok: boolean;
}

/** Lo que se pudo comprobar, en el orden en que se marca. */
function checksOf(document: VerifiedDocument, withFile: boolean): readonly Check[] {
  const fileCheck = withFile
    ? { label: 'El archivo no cambió después de firmado', detail: 'Huella SHA-256' }
    : { label: 'Para saber si el archivo cambió, cargue el PDF', detail: 'Sin revisar' };
  const count = document.signatures;
  return [
    { label: 'Documento encontrado', detail: document.company, ok: true },
    { ...fileCheck, ok: withFile },
    {
      label: 'Firmaron las partes',
      detail: `${String(count)} ${count === 1 ? 'firma' : 'firmas'}`,
      ok: true,
    },
    { label: 'Sello de tiempo', detail: formatDateTime(document.completed_at), ok: true },
  ];
}

function CheckRow(props: { readonly check: Check; readonly index: number }): JSX.Element {
  const { check, index } = props;
  return (
    <li
      data-ok={check.ok ? '' : undefined}
      className="site-check"
      style={cssVars({ '--k': index })}
    >
      <span className="site-tick">
        {check.ok ? <SiteIcon name="check" className="size-3.5" /> : null}
      </span>
      <span className="text-white">{check.label}</span>
      <span className="site-num text-right text-[0.8125rem] break-words">{check.detail}</span>
    </li>
  );
}

function VerifiedPanel(props: {
  readonly document: VerifiedDocument;
  readonly hash: string | null;
}): JSX.Element {
  const { document, hash } = props;
  return (
    <>
      <ul>
        {checksOf(document, hash !== null).map((check, index) => (
          <CheckRow key={check.label} check={check} index={index} />
        ))}
      </ul>
      <dl className="site-check mt-2 grid-cols-1! text-[0.8125rem]" style={cssVars({ '--k': 4 })}>
        <div>
          <dt>Emitido por</dt>
          <dd className="font-medium text-white">{document.company}</dd>
        </div>
        <div>
          <dt>Código de verificación</dt>
          <dd className="site-num text-white">{document.verification_code}</dd>
        </div>
        {hash === null ? null : (
          <div>
            <dt>Huella del archivo</dt>
            <dd className="site-num break-all text-white">{hash}</dd>
          </div>
        )}
      </dl>
    </>
  );
}

function VerifyResult({ form }: { readonly form: VerifyForm }): JSX.Element {
  const { data } = form.verify;
  if (data === undefined) {
    return (
      <div className="flex flex-col gap-3">
        <p className="font-semibold text-white">Qué comprobamos</p>
        <p>Que el documento existe, cuántas partes lo firmaron y cuándo quedó sellado.</p>
        <p>Si carga el PDF, también si cambió después de firmado, aunque sea en una letra.</p>
      </div>
    );
  }
  if (data.result === 'valid' && data.document !== null) {
    return <VerifiedPanel document={data.document} hash={form.hash} />;
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="font-semibold text-white">{VERIFICATION_RESULTS[data.result]}</p>
      <p>
        {data.result === 'mismatch'
          ? 'Pida de nuevo el PDF a quien se lo envió: el que cargó no es igual al que se firmó.'
          : form.code === ''
            ? FILE_NOT_FOUND
            : 'También puede comprobarlo con el archivo PDF.'}
      </p>
    </div>
  );
}

function VerifyFormPanel({ form }: { readonly form: VerifyForm }): JSX.Element {
  const hydrated = useHydrated();
  const { verify, code } = form;
  const unknown = verify.data?.result === 'not_found' && code !== '';
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void form.submit();
  };
  return (
    <form noValidate onSubmit={onSubmit} className="mt-7 flex flex-col gap-4">
      {verify.isError ? <FormError error={verify.error} /> : null}
      <div
        key={verify.submittedAt}
        className={`flex flex-col gap-4 ${unknown ? 'site-shake' : ''}`}
      >
        <VerifyFields form={{ ...form, problem: form.problem ?? (unknown ? NOT_FOUND : null) }} />
      </div>
      <button
        type="submit"
        disabled={!hydrated || verify.isPending}
        className={`${siteButton('white')} self-start`}
      >
        {verify.isPending ? 'Verificando…' : 'Verificar'}
        {verify.isPending ? null : <GoIcon />}
      </button>
    </form>
  );
}

export function VerifySection(): JSX.Element {
  const form = useVerifyForm();
  return (
    <section
      aria-labelledby="verificar-titulo"
      id="verificar"
      data-enter="plane"
      className="site-dark site-verify site-section relative overflow-x-clip"
    >
      <OldAnchors ids={['portal']} />
      <div className="site-frame grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <SiteTitle id="verificar-titulo">Verifique un documento firmado.</SiteTitle>
          <p className="site-lead mt-4">
            Escriba el código que aparece al pie del documento o cargue el PDF. Le decimos cuántas
            firmas tiene, cuándo se selló y, con el PDF, si cambió después.
          </p>
          <VerifyFormPanel form={form} />
        </div>
        <div key={form.verify.submittedAt} role="status" className="site-verify-result site-dark">
          <VerifyResult form={form} />
        </div>
      </div>
    </section>
  );
}
