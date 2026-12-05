import { ConfigError } from '@arza/api/platform';
import { describe, expect, it } from 'vitest';

import { loadWorkerConfig } from './load-worker-config.js';

// Variables ficticias (CLAUDE.md: nunca datos reales).
const VALID = {
  NODE_ENV: 'test',
  APP_ENV: 'local',
  DATABASE_URL: 'postgresql://app_user:ficticia@127.0.0.1:1/arza_one',
  VALKEY_URL: 'redis://:ficticia@127.0.0.1:1',
  APP_URL: 'http://localhost:3000/app',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  MAIL_FROM: 'ARZA ONE <no-responder@arza-one.test>',
  S3_ENDPOINT: 'http://127.0.0.1:1',
  S3_REGION: 'garage',
  S3_BUCKET: 'arza-one-test',
  S3_ACCESS_KEY: 'ficticia',
  S3_SECRET_KEY: 'ficticia',
  CLAMAV_HOST: 'localhost',
  GOTENBERG_URL: 'http://localhost:3001',
  SIGNATURE_HMAC_KEY: 'ficticia-firma-ficticia-firma-ficticia-firma',
};

function problemsOf(raw: Record<string, string | undefined>): readonly string[] {
  try {
    loadWorkerConfig(raw);
  } catch (error) {
    if (error instanceof ConfigError) return error.problems;
    throw error;
  }
  return [];
}

describe('certificado del sello de los PDF firmados (B43)', () => {
  it('fuera de producción puede faltar: se usa uno temporal', () => {
    expect(problemsOf(VALID)).toEqual([]);
  });

  it('en producción es obligatorio, con su clave', () => {
    const problems = problemsOf({ ...VALID, APP_ENV: 'production', NODE_ENV: 'production' });
    expect(problems).toEqual([
      'PDF_SEAL_PKCS12: falta; es obligatoria',
      'PDF_SEAL_PASSPHRASE: falta; es obligatoria',
    ]);
  });

  it('no acepta el certificado sin su clave', () => {
    expect(problemsOf({ ...VALID, PDF_SEAL_PKCS12: 'ZmljdGljaW8=' })).toEqual([
      'PDF_SEAL_PASSPHRASE: falta; es obligatoria',
    ]);
  });

  it('el certificado debe venir en base64', () => {
    const problems = problemsOf({
      ...VALID,
      PDF_SEAL_PKCS12: 'no es base64 ***',
      PDF_SEAL_PASSPHRASE: 'ficticia',
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^PDF_SEAL_PKCS12: .+/);
  });
});

describe('configuración del worker', () => {
  it('acepta una configuración completa y aplica los valores por defecto', () => {
    const config = loadWorkerConfig({ ...VALID, SMTP_USER: '' });
    expect(config.SMTP_PORT).toBe(1025);
    expect(config.WORKER_CONCURRENCY).toBe(5);
    expect(config.LOG_LEVEL).toBe('info');
    expect(config.CLAMAV_PORT).toBe(3310);
    expect(config.SMTP_USER).toBeUndefined();
  });

  it('no arranca si falta una variable y dice cuál, sin mostrar valores', () => {
    expect(problemsOf({ ...VALID, VALKEY_URL: undefined })).toEqual([
      'VALKEY_URL: falta; es obligatoria',
    ]);
    try {
      loadWorkerConfig({ ...VALID, DATABASE_URL: 'mysql://usuario:secreta@x/y' });
    } catch (error) {
      expect(String(error)).toContain('El worker no puede arrancar');
      expect(String(error)).not.toContain('secreta');
    }
  });

  it('rechaza formatos inválidos', () => {
    const problems = problemsOf({ ...VALID, SMTP_PORT: 'veinticinco', WORKER_CONCURRENCY: '0' });
    expect(problems.join('\n')).toMatch(/SMTP_PORT: .+/);
    expect(problems.join('\n')).toMatch(/WORKER_CONCURRENCY: .+/);
  });
});

describe('llave de la firma electrónica (B50, decisión 7)', () => {
  it('sin la llave el worker no arranca', () => {
    expect(problemsOf({ ...VALID, SIGNATURE_HMAC_KEY: undefined })).toEqual([
      'SIGNATURE_HMAC_KEY: falta; es obligatoria',
    ]);
  });

  it('rechaza una llave corta o con el valor de ejemplo, sin mostrarla', () => {
    const short = problemsOf({ ...VALID, SIGNATURE_HMAC_KEY: 'corta' });
    const example = problemsOf({
      ...VALID,
      SIGNATURE_HMAC_KEY: 'REEMPLAZAR-REEMPLAZAR-REEMPLAZAR-REEMPLAZAR',
    });
    expect(short).toHaveLength(1);
    expect(short[0]).toMatch(/^SIGNATURE_HMAC_KEY: /u);
    expect(example).toEqual([
      'SIGNATURE_HMAC_KEY: conserva el valor de ejemplo; genere una llave al azar',
    ]);
    expect([...short, ...example].join(' ')).not.toMatch(/corta|REEMPLAZAR-/u);
  });

  it('acepta llaves anteriores separadas por comas, pero no la actual entre ellas', () => {
    const previous = 'ficticia-anterior-ficticia-anterior-ficticia';
    const config = loadWorkerConfig({ ...VALID, SIGNATURE_HMAC_KEY_PREVIOUS: ` ${previous} ,` });
    expect(config.SIGNATURE_HMAC_KEY_PREVIOUS).toEqual([previous]);
    expect(problemsOf({ ...VALID, SIGNATURE_HMAC_KEY_PREVIOUS: VALID.SIGNATURE_HMAC_KEY })).toEqual(
      ['SIGNATURE_HMAC_KEY_PREVIOUS: repite la llave actual; ahí solo van las llaves anteriores'],
    );
  });
});
