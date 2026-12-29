import type { Metadata } from 'next';
import type { JSX } from 'react';

import { AppModule } from '../../../../components/app-module';
import { PageHeader } from '../../../../components/app-shell/page-header';
import {
  FeedbackSection,
  FormSection,
} from '../../../../features/design-system/component-sections';
import {
  ButtonSection,
  ModuleColorSection,
} from '../../../../features/design-system/button-section';
import { ChartSection } from '../../../../features/design-system/chart-sections';
import { HierarchySection } from '../../../../features/design-system/hierarchy-section';
import { StateSection } from '../../../../features/design-system/state-section';
import { ColorSection, TypographySection } from '../../../../features/design-system/token-sections';

export const metadata: Metadata = { title: 'Sistema de diseño' };

/** Muestrario del sistema de diseño (16.2) para revisar marca, componentes y estados. */
export default function DesignSystemPage(): JSX.Element {
  return (
    <AppModule module="sistema-de-diseno" className="contents">
      <PageHeader
        title="Sistema de diseño"
        description="Colores, tipografías, componentes, estados y gráficas de ARZA ONE."
      />
      <ColorSection />
      <TypographySection />
      <HierarchySection />
      <ButtonSection />
      <ModuleColorSection />
      <FeedbackSection />
      <FormSection />
      <StateSection />
      <ChartSection />
    </AppModule>
  );
}
