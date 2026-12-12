import { describe, expect, it } from 'vitest';

import { testEnv } from '../../../test/support/test-env.js';
import { ConfigError, loadConfig } from './load-config.js';

function problemsOf(raw: Record<string, string | undefined>): readonly string[] {
  try {
    loadConfig(raw);
  } catch (error) {
    if (error instanceof ConfigError) return error.problems;
    throw error;
  }
  return [];
}

describe('configuración validada al arrancar', () => {
  it('acepta una configuración completa y aplica los valores por defecto', () => {
    const config = loadConfig(testEnv());
    expect(config.API_PORT).toBe(4000);
    expect(config.RATE_LIMIT_MAX_REQUESTS).toBe(100);
    expect(config.GIT_COMMIT).toBe('unknown');
  });

  it('rechaza una variable obligatoria que falta', () => {
    expect(problemsOf(testEnv({ DATABASE_URL: undefined }))).toEqual([
      'DATABASE_URL: falta; es obligatoria',
    ]);
  });

  it('trata una variable vacía como faltante', () => {
    expect(problemsOf(testEnv({ S3_BUCKET: '  ' }))).toEqual(['S3_BUCKET: falta; es obligatoria']);
  });

  it('rechaza una variable con formato inválido', () => {
    const problems = problemsOf(testEnv({ RATE_LIMIT_MAX_REQUESTS: 'cien', APP_ENV: 'dev' }));
    expect(problems).toHaveLength(2);
    expect(problems.join('\n')).toMatch(/RATE_LIMIT_MAX_REQUESTS: .+/);
    expect(problems.join('\n')).toMatch(/APP_ENV: .+/);
  });

  it('rechaza una conexión a base de datos que no es de PostgreSQL', () => {
    expect(problemsOf(testEnv({ DATABASE_URL: 'mysql://user@localhost/db' }))).toHaveLength(1);
  });

  it('nunca incluye el valor de una variable en el mensaje', () => {
    const error = new ConfigError(problemsOf(testEnv({ S3_ENDPOINT: 'valor-secreto-de-prueba' })));
    expect(error.message).toContain('S3_ENDPOINT');
    expect(error.message).not.toContain('valor-secreto-de-prueba');
  });
});

describe('llave de la firma electrónica al arrancar (B50, decisión 7)', () => {
  const key = testEnv()['SIGNATURE_HMAC_KEY'] ?? '';

  it('sin la llave, o con una corta, la API no arranca', () => {
    expect(problemsOf(testEnv({ SIGNATURE_HMAC_KEY: undefined }))).toEqual([
      'SIGNATURE_HMAC_KEY: falta; es obligatoria',
    ]);
    expect(problemsOf(testEnv({ SIGNATURE_HMAC_KEY: 'x'.repeat(31) }))).toHaveLength(1);
  });

  it('rechaza el valor de ejemplo', () => {
    expect(problemsOf(testEnv({ SIGNATURE_HMAC_KEY: 'Reemplazar'.repeat(4) }))).toEqual([
      'SIGNATURE_HMAC_KEY: conserva el valor de ejemplo; genere una llave al azar',
    ]);
  });

  it('no puede ser igual a CSRF_SECRET ni a FIELD_ENCRYPTION_KEY, y no muestra el valor', () => {
    const csrf = testEnv()['CSRF_SECRET'] ?? '';
    const cipher = testEnv()['FIELD_ENCRYPTION_KEY'] ?? '';
    expect(problemsOf(testEnv({ SIGNATURE_HMAC_KEY: csrf }))).toEqual([
      'SIGNATURE_HMAC_KEY: es igual a CSRF_SECRET; cada secreto debe ser distinto',
    ]);
    const problems = problemsOf(testEnv({ SIGNATURE_HMAC_KEY: cipher }));
    expect(problems).toEqual([
      'SIGNATURE_HMAC_KEY: es igual a FIELD_ENCRYPTION_KEY; cada secreto debe ser distinto',
    ]);
    expect(new ConfigError(problems).message).not.toContain(cipher);
  });

  it('las llaves anteriores son opcionales y no repiten la actual', () => {
    expect(loadConfig(testEnv()).SIGNATURE_HMAC_KEY_PREVIOUS).toEqual([]);
    expect(problemsOf(testEnv({ SIGNATURE_HMAC_KEY_PREVIOUS: `otra-${key}, ${key}` }))).toEqual([
      'SIGNATURE_HMAC_KEY_PREVIOUS: repite la llave actual; ahí solo van las llaves anteriores',
    ]);
    expect(problemsOf(testEnv({ SIGNATURE_HMAC_KEY_PREVIOUS: 'corta' }))).toHaveLength(1);
  });
});
