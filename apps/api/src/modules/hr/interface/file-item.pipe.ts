import { Injectable, type PipeTransform } from '@nestjs/common';
import { fileItemCodeSchema, type FileItemCode } from '@arza/contracts';

import { hrNotFound } from '../application/hr-support.js';

/** Ítem de la historia laboral en la ruta: de RE-GTH-002, el complementario o uno del cargo. */
@Injectable()
export class FileItemPipe implements PipeTransform<unknown, FileItemCode> {
  transform(value: unknown): FileItemCode {
    const parsed = fileItemCodeSchema.safeParse(value);
    if (!parsed.success) throw hrNotFound('El ítem del expediente no existe.');
    return parsed.data;
  }
}
