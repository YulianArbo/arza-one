import type { BreakMaterial } from '@arza/contracts';
import { Button } from '@arza/ui';
import type { JSX } from 'react';

import { ActionIcon } from '../../lib/ui/action-icon';
import { SupportButton } from '../files/support-button';
import { MY_BREAKS } from './break-queries';

/** Archivo y video de una rutina, si los tiene. El video se abre en su sitio, en otra pestaña. */
export function MaterialLinks(props: {
  readonly material: Pick<BreakMaterial, 'id' | 'title' | 'has_file' | 'video_url'>;
  /** Dónde pedir el archivo; por defecto, la ruta del colaborador. */
  readonly base?: string;
}): JSX.Element {
  const { material, base = `${MY_BREAKS}/materials` } = props;
  return (
    <div className="flex flex-wrap gap-2 empty:hidden">
      {material.has_file ? (
        <SupportButton
          path={`${base}/${material.id}/file`}
          label="Abrir archivo"
          context={material.title}
        />
      ) : null}
      {material.video_url === null ? null : (
        <Button asChild size="sm" variant="outline">
          <a
            href={material.video_url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Ver video de ${material.title}, se abre en otra pestaña`}
          >
            <ActionIcon label="Ver video" />
            Ver video
          </a>
        </Button>
      )}
    </div>
  );
}
