import { HttpStatus } from '@nestjs/common';
import { FINANCE_ERROR_CODES } from '@arza/contracts';

import { AppError } from '../../../platform/errors/app-error.js';
import type { ValidFromProblem } from '../../core/index.js';

// Mensajes de los parámetros tributarios (B23): claros, en español y con trato de usted.

const VALID_FROM_MESSAGES: Readonly<Record<ValidFromProblem, string>> = {
  in_past: 'El valor nuevo debe empezar hoy o más adelante: el pasado no se reescribe.',
  not_after_latest:
    'El valor nuevo debe empezar después del último autorizado. Elija una fecha posterior.',
};

export function taxParameterUnknown(): AppError {
  return new AppError(
    HttpStatus.NOT_FOUND,
    FINANCE_ERROR_CODES.taxParameterUnknown,
    'Ese valor no está registrado en los parámetros tributarios y laborales.',
  );
}

export function taxLabelRequired(): AppError {
  return new AppError(
    HttpStatus.UNPROCESSABLE_ENTITY,
    FINANCE_ERROR_CODES.taxParameterUnknown,
    'Es un parámetro nuevo: escriba su nombre, por ejemplo «IVA general».',
  );
}

export function taxValidFromInvalid(problem: ValidFromProblem): AppError {
  return new AppError(
    HttpStatus.UNPROCESSABLE_ENTITY,
    FINANCE_ERROR_CODES.taxValidFromInvalid,
    VALID_FROM_MESSAGES[problem],
  );
}

export function taxTentative(): AppError {
  return new AppError(
    HttpStatus.CONFLICT,
    FINANCE_ERROR_CODES.taxTentative,
    'El valor está «por confirmar». Verifique la norma, corríjalo si cambió y quite esa marca antes de autorizarlo.',
  );
}
