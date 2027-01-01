# Texto de los afiches de la vitrina

Plan aprobado por el propietario el 01/01/2027, sobre el boceto «Borde a borde» aprobado el 31/12/2026. **Estado: fusionado en `main` el 01/01/2027 (solicitud 217, `50652fc5`), sin desplegar.** Producción no se tocó.

## Qué pasaba

En un portátil de 1536 × 730, el título «Un documento firmado que cualquiera puede comprobar» medía 80 px y ocupaba 6 renglones. El primero quedaba debajo del encabezado y los botones, sobre los controles. El tamaño del título dependía solo del ancho de la pantalla, y el afiche corta lo que no cabe.

## Qué se hizo

- El título es más pequeño y, desde 900 px de ancho, también se ajusta al alto de la pantalla.
- El alto mínimo del afiche en computador baja de 640 a 480 px, para que quepa en pantallas bajas.
- Se cambiaron tres reglas en su sitio, en `apps/web/src/app/(public)/site.css`. El afiche sigue de borde a borde. No cambian fotos, franjas, colores, textos, botones, controles, turno ni movimiento.
- `apps/web/e2e/site-layout.spec.ts` mide los cuatro afiches en once tamaños de pantalla. Las pruebas anteriores no se modificaron.

Sin cambios en API, contratos, permisos, migraciones ni dependencias.

## Antes y después

Medidas del afiche «Un documento firmado…» en Chromium.

| Caso                                 | Antes              | Después            |
| ------------------------------------ | ------------------ | ------------------ |
| Título a 1536 × 730                  | 80 px, 6 renglones | 54 px, 4 renglones |
| Del encabezado al título, 1536 × 730 | 25 px por debajo   | 103 px libres      |
| De los botones a los controles       | se montan 13 px    | 110 px libres      |
| Afiche a 1280 × 585                  | se pasa 123 px     | cabe completo      |
| Afiche a 1366 × 641                  | se pasa 67 px      | cabe completo      |
| Afiche a 390 × 844                   | se pasa 14 px      | cabe completo      |

## Cómo probarlo

1. Abra el sitio público en un portátil y pase los cuatro afiches con las flechas.
2. El título debe verse completo debajo del encabezado, y los botones, encima de los controles.
3. Baje la altura de la ventana del navegador: el título se reduce y todo sigue visible.
4. Repita en el celular.

## Verificación

| Revisión                                           | Resultado                                                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Prueba nueva con los estilos anteriores            | falla a 1280 × 585, 1366 × 641 y 1536 × 730, como se esperaba                                          |
| `site-layout.spec.ts` completa, Chromium y WebKit  | 52 de 52                                                                                               |
| Capturas a 390 × 844 y 1536 × 730                  | antes y después, claro y oscuro; también el después en WebKit                                          |
| Todas las pruebas de navegador, Chromium           | 725 de 725                                                                                             |
| Analizador, tipos, límites, secretos y compilación | en verde                                                                                               |
| Unitarias                                          | en verde; cuatro pasaron su límite de tiempo con el equipo cargado y pasaron al repetirlas             |
| Formato y código sin uso                           | sin hallazgos en el proyecto; en este equipo marcan carpetas locales que no están en Git               |
| Integración con base de datos                      | en verde en GitHub (solicitud 217); en este equipo no terminaron: Docker se cerró por falta de memoria |

## Qué queda

- Probarlo en un iPhone real: WebKit se corrió en el computador, no en el teléfono. Las verificaciones de GitHub solo usan Chromium.
- En celulares pequeños (320 × 568 y 360 × 640) el afiche sigue siendo más alto que la pantalla y hay que bajar para verlo completo. Ya pasaba; ahora se pasa menos (289 y 193 px, antes 344 y 212).
- El despliegue, cuando el propietario lo autorice.
