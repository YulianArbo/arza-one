// Tipos de las imágenes importadas (.webp, .png…). Next los declara en next-env.d.ts, que genera al
// compilar y no está en Git: sin esta línea, el análisis falla en un equipo limpio.
import type {} from '../node_modules/next/image-types/global.d.ts';
