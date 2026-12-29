# Pruebas de API: pico y placa (RestAssured)

**Día 10** · QA · Java 17 · RestAssured 6 · JUnit 5 · JSON Schema

Suite de pruebas de **caja negra** para la [API de pico y placa](../2026-12-20-pico-placa-api). La API corre como un proceso aparte y las pruebas solo la conocen por HTTP, igual que un cliente real: contrato JSON, reglas con datos en CSV, coherencia entre endpoints y errores.

## Qué cubre

| Clase | Qué valida |
|---|---|
| `ContratoTest` | Cada respuesta contra su esquema JSON (campos, tipos, formatos). Un campo de más o de menos hace fallar la prueba. |
| `ConsultaTest` | 18 casos leídos de [`consultas.csv`](src/test/resources/datos/consultas.csv): límites de la franja, festivos, fines de semana, cambio de año, 29 de febrero y motos. También placas escritas de varias formas, tildes y hora por defecto. |
| `CoherenciaTest` | Que los endpoints no se contradigan: el calendario del mes coincide con preguntar día por día, la próxima restricción es el siguiente día del calendario y ningún festivo aparece como restringido. |
| `FestivosTest` | Semana Santa, festivos trasladados, orden y límites del rango de años. |
| `ErroresTest` | Ciudad, placa, fecha, mes y año inválidos, parámetros ausentes y método no permitido, con el formato RFC 7807. |
| `HallazgosTest` | Regresión de los defectos encontrados y ya corregidos, descritos abajo. |

**80 pruebas.**

### Defectos encontrados

La suite encontró tres defectos que las 49 pruebas propias de la API no veían. El más serio: si `fechaHora` llegaba en UTC (como la envía `toISOString()` de JavaScript), la API ignoraba la zona horaria y podía responder por el día equivocado. Los tres ya están corregidos. Los pasos, la causa y la corrección de cada uno están en [HALLAZGOS.md](HALLAZGOS.md).

### ¿Las pruebas de verdad detectan errores?

Para comprobarlo se dañó la API a propósito, un cambio a la vez, y se corrió la suite contra cada versión. Detectó los siete:

| Cambio en la API | Pruebas que fallan |
|---|---|
| La franja incluye su hora final | 1 |
| Se aplica pico y placa en festivos | 5 |
| La "próxima restricción" puede ser hoy | 16 |
| El calendario omite el último día del mes | 2 |
| Las motos usan el último dígito y no el primero | 2 |
| Ciudad desconocida devuelve 400 y no 404 | 3 |
| Un campo del calendario cambia de nombre | 1 |

## Cómo ejecutarla

Necesitas JDK 17 o superior, Maven y el repositorio completo, porque la suite compila y levanta la API vecina.

```bash
cd apps/2026-12-23-pruebas-api-pico-placa
mvn test
```

No hay que arrancar nada antes. Otras formas de correrla:

```bash
mvn test -Dgroups=humo                          # solo el contrato, revisión rápida
mvn test -Dgroups=regresion                     # solo los defectos corregidos
mvn test -Dapi.url=http://localhost:8080        # contra una API que ya está arriba
```

Si algo falla, la consola muestra la petición y la respuesta completas. El registro de la API queda en `target/api.log`.

## Decisiones de diseño

- **Proceso aparte en vez de MockMvc.** La API ya tiene pruebas internas. Estas pasan por el servidor, la serialización y la codificación reales, y sirven sin cambios contra otro ambiente con `-Dapi.url`.
- **Puerto libre asignado por el sistema** (`--server.port=0`), leído del registro de arranque. No choca con lo que haya en el 8080.
- **Una sola instancia para toda la suite.** Una extensión de JUnit la levanta la primera vez y la cierra al final. Es seguro porque la API es de solo lectura.
- **Datos en CSV.** Agregar un caso es agregar una línea, sin tocar Java.
- **Propiedades además de ejemplos.** `CoherenciaTest` no repite las reglas de ninguna ciudad, así que sigue sirviendo si un decreto cambia dígitos u horarios.
- **Los defectos se prueban desde que aparecen.** Mientras estuvieron abiertos, `HallazgosTest` describía el comportamiento equivocado; al corregir la API esas pruebas fallaron, como se esperaba, y pasaron a exigir el comportamiento correcto.

## Retroalimentación

¿Falta un caso o encontraste otro defecto? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
