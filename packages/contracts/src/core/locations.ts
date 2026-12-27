import { z } from 'zod';

// Banco de ubicaciones: departamentos y municipios del DANE (DIVIPOLA) y, donde la alcaldía los
// publica, localidades o comunas y barrios. Es una lista de referencia, igual para toda empresa.

const sourceFields = {
  source: z.string().describe('Entidad que publica la lista'),
  source_date: z.iso.date().describe('Fecha de corte de la lista'),
};

export const municipalityListResponseSchema = z.object({
  ...sourceFields,
  departments: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      municipalities: z.array(
        z.object({ code: z.string().describe('Código DANE de cinco dígitos'), name: z.string() }),
      ),
    }),
  ),
});

export const neighborhoodListResponseSchema = z.object({
  data: z
    .object({
      ...sourceFields,
      division: z.string().describe('Cómo se divide la ciudad: localidad, comuna o sector'),
      zones: z.array(
        z.object({
          name: z.string().describe('Vacío si la fuente no dice a qué zona pertenecen'),
          neighborhoods: z.array(z.string()),
        }),
      ),
    })
    .nullable()
    .describe('Vacío si el municipio no publica su lista: el barrio se escribe'),
});

export const municipalityCodeSchema = z.string().regex(/^\d{5}$/, 'Elija el municipio de la lista');

const place = (max: number) => z.string().trim().min(1).max(max).nullable().default(null);

/** Dónde queda una dirección. Con municipio, la ciudad la escribe la API a partir de la lista. */
export const locationFields = {
  municipality_code: municipalityCodeSchema.nullable().default(null).describe('Código DANE'),
  zone: place(80).describe('Localidad, comuna o sector'),
  neighborhood: place(120).describe('Barrio'),
  rural_area: place(120).describe('Vereda; una vereda no es un barrio'),
};

export type LocationInput = z.infer<z.ZodObject<typeof locationFields>>;

/** Una dirección queda en un barrio o en una vereda. */
export function checkLocation(value: LocationInput, context: z.RefinementCtx): void {
  if (value.neighborhood === null || value.rural_area === null) return;
  const message = 'Escriba el barrio o la vereda, no los dos.';
  context.addIssue({ code: 'custom', path: ['rural_area'], message });
}

export type MunicipalityListResponse = z.infer<typeof municipalityListResponseSchema>;
export type NeighborhoodListResponse = z.infer<typeof neighborhoodListResponseSchema>;
