'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChangeMark,
  ExpandableList,
  ExpandableRow,
  FactGroups,
  ProgressPath,
  ProgressStrips,
  SectionTabs,
} from '@arza/ui';
import { useState, type JSX } from 'react';

// Datos de ejemplo del muestrario: no corresponden a registros reales.
const STEPS = ['Borrador', 'En revisión', 'Aprobada', 'Cerrada'];

const FACTS = [
  {
    title: 'Contacto',
    facts: [
      { label: 'Correo', value: 'ejemplo@demo.test' },
      { label: 'Ciudad', value: 'Medellín' },
      { label: 'Teléfono', value: null },
    ],
  },
];

function RowsSample(): JSX.Element {
  return (
    <ExpandableList label="Solicitudes de ejemplo">
      <ExpandableRow
        id="ej-1"
        code="EJ-001"
        title="Papelería de oficina"
        detail="Solicitada el 15/12/2026"
        status={<Badge tone="warning">En revisión</Badge>}
      >
        <FactGroups groups={FACTS} />
      </ExpandableRow>
      <ExpandableRow
        id="ej-2"
        code="EJ-002"
        title="Equipos de cómputo"
        detail="Solicitada el 18/12/2026"
        status={<Badge tone="success">Aprobada</Badge>}
      >
        <FactGroups groups={FACTS} />
      </ExpandableRow>
    </ExpandableList>
  );
}

function ProgressSample(): JSX.Element {
  const [step, setStep] = useState(1);
  return (
    <div className="flex flex-col items-start gap-5">
      <ChangeMark value={step} className="w-full">
        <ProgressPath steps={STEPS} status={STEPS[step] ?? ''} current={step} />
      </ChangeMark>
      <Button
        variant="outline"
        onClick={() => {
          setStep((step + 1) % STEPS.length);
        }}
      >
        Avanzar el ejemplo
      </Button>
      <div className="flex w-full flex-col gap-2">
        <p>2 de 5 recibidos · 1 en revisión · 1 no aplica</p>
        <ProgressStrips
          label="2 de 5 recibidos, 1 en revisión y 1 no aplica"
          strips={['done', 'done', 'review', 'skipped', 'empty']}
        />
      </div>
    </div>
  );
}

const TABS = [
  { id: 'ej-filas', label: 'Filas', content: () => <RowsSample /> },
  { id: 'ej-avance', label: 'Avance', pending: 2, content: () => <ProgressSample /> },
  { id: 'ej-datos', label: 'Datos', pending: 1, content: () => <FactGroups groups={FACTS} /> },
];

/** Piezas de la estructura «Franja» (28/12/2026): pestañas, filas que se abren, avance y datos. */
export function StructureSection(): JSX.Element {
  return (
    <Card aria-labelledby="structure-title" id="estructura">
      <CardHeader>
        <CardTitle id="structure-title">Piezas de la estructura</CardTitle>
        <CardDescription>
          Pestañas con lo que falta, filas que se abren, franjas de avance y grupos de datos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <SectionTabs label="Piezas de ejemplo" tabs={TABS} />
      </CardContent>
    </Card>
  );
}
