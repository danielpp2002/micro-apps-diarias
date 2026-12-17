# Pruebas E2E del tablero de postulaciones (Playwright)

Suite de automatización de pruebas end-to-end para el [Tablero de postulaciones](../2026-12-16-tablero-postulaciones) (Angular), escrita con **Playwright + TypeScript**. Prueba la app compilada en un navegador real, como la usaría una persona: formulario, drag and drop con el mouse, avisos que dependen de la fecha, respaldo JSON y accesibilidad.

## Qué cubre

| Archivo | Qué valida |
|---|---|
| `agregar.spec.ts` | Agregar una postulación: datos en la tarjeta, salario en COP, enlace, mensaje, limpieza del formulario, orden y lo que queda en `localStorage`. |
| `validaciones.spec.ts` | Campos obligatorios, salario negativo, enlaces inválidos (pruebas parametrizadas), corrección del error y fecha máxima. |
| `mover.spec.ts` | Mover con el selector "Mover a" y con **drag and drop real** del mouse, estadísticas (tasa de respuesta, ofertas, activas) y eliminar. |
| `filtros.spec.ts` | Búsqueda sin tildes ni mayúsculas, filtro por modalidad y combinación de ambos. |
| `seguimiento.spec.ts` | Aviso de "escribe al reclutador" a los 10 días, usando el **reloj simulado** de Playwright (`page.clock`) para fijar y adelantar la fecha. |
| `respaldo.spec.ts` | Exportar (descarga y nombre del archivo), importar en "otro navegador" (contexto nuevo) y cuatro archivos inválidos que no deben borrar nada. |
| `persistencia.spec.ts` | Recargar la página, datos dañados en `localStorage` y registros mezclados válidos e inválidos. |
| `accesibilidad.spec.ts` | Revisión automática WCAG 2.1 A/AA con **axe-core**, con tablero vacío y con tarjetas, avisos y errores. |
| `movil.spec.ts` | Proyecto aparte con un Pixel 7 emulado: flujo táctil y que no haya desborde horizontal. |

**37 tests** (35 en escritorio + 2 en móvil). Corren en paralelo en unos 16 segundos.

### Un hallazgo real

La revisión de accesibilidad encontró que el texto "Sin postulaciones" de las columnas vacías tenía un contraste de **2,34:1** (WCAG AA pide 4,5:1). Se corrigió en el tablero (`#94a3b8` → `#475569`, unos 7:1) en el mismo commit, y este test evita que vuelva a pasar.

## Cómo ejecutarla

Requisitos: Node.js 22 o superior.

```bash
cd apps/2026-12-17-e2e-tablero-postulaciones
npm install
npx playwright install chromium
npm test
```

`npm test` hace tres cosas:

1. `tsc --noEmit`: revisa los tipos de los tests.
2. `npm run preparar`: instala y compila el tablero (`../2026-12-16-tablero-postulaciones`) si no está compilado. Usa `node scripts/preparar-app.mjs --forzar` para recompilarlo después de cambiarlo.
3. `playwright test`: levanta un servidor estático sin dependencias (`scripts/servidor.mjs`, puerto 4310) y corre la suite.

Otros comandos útiles:

```bash
npm run reporte          # abre el reporte HTML de la última ejecución
npm run test:ui          # modo interactivo de Playwright para ver cada paso
npx playwright test --project=movil
npx playwright test --repeat-each=4   # buscar pruebas inestables
```

En GitHub Actions el reporte HTML se sube como artefacto (`reporte-2026-12-17-e2e-tablero-postulaciones`) aunque los tests fallen, con trazas y capturas de los que fallaron.

## Decisiones de diseño

- **Page Object Model** (`paginas/tablero.pagina.ts`): los tests hablan en el idioma de la persona usuaria ("agregar", "mover a Entrevista") y los selectores viven en un solo lugar. Si cambia el HTML se arregla un archivo, no treinta tests.
- **Selectores accesibles primero**: `getByRole`, `getByLabel` y `data-testid` en vez de clases CSS. Así los tests también comprueban que los controles tienen nombre accesible.
- **Fixture con reloj fijo** (`tests/fixtures.ts`): todos los tests ven el 17 de diciembre de 2026 en zona horaria de Bogotá. Sin esto, el aviso de seguimiento cambiaría según el día en que corra el CI.
- **Datos con el patrón builder** (`datos/postulaciones.ts`): `unaPostulacion({ etapa: 'oferta' })` da un registro válido con solo lo que importa para el test. El estado se siembra directo en `localStorage` en vez de llenar el formulario cada vez: más rápido y cada test prueba una sola cosa.
- **Aislamiento**: Playwright crea un contexto de navegador nuevo por test, así que no hay datos compartidos y los tests corren en paralelo sin orden.
- **Drag and drop paso a paso**: Angular CDK necesita varios eventos de movimiento para reconocer un arrastre, por eso `arrastrar()` usa `mouse.down/move/up` con pasos intermedios en vez de un solo `dragTo`. Se probó con `--repeat-each=4` (148 ejecuciones) sin fallos intermitentes.
- **La app se prueba compilada**, como en producción, y no con `ng serve`: arranca más rápido y no depende del servidor de desarrollo.
- **Reintentos solo en CI** (`retries: 1`) y trazas solo si algo falla, para que un fallo real no quede escondido en local.

## Retroalimentación

¿Falta un caso de prueba o encontraste un error? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
