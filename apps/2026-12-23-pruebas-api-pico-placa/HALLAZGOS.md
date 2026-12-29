# Hallazgos

Defectos encontrados al probar la [API de pico y placa](../2026-12-20-pico-placa-api) por HTTP. Los tres se corrigieron el 29 de diciembre de 2026 y cada uno tiene una prueba de regresión en [`HallazgosTest`](src/test/java/co/danielpena/pruebasapi/HallazgosTest.java). En cada caso, "Actual" es lo que hacía la API al momento del hallazgo.

| ID | Resumen | Severidad | Estado |
|---|---|---|---|
| H-01 | Ignora la zona horaria de `fechaHora` | Alta | Corregido |
| H-02 | Rechaza fechas válidas al final del rango | Baja | Corregido |
| H-03 | Los errores 404 de ruta y 405 no usan `problem+json` | Baja | Corregido |

## H-01: ignora la zona horaria de `fechaHora`

**Pasos**

```bash
curl "http://localhost:8080/api/pico-placa?ciudad=bogota&placa=ABC126&fechaHora=2026-12-23T02:30:00Z"
```

- **Esperado:** convertir a la hora de Colombia (22 de diciembre, 21:30) o rechazar el valor con un 400.
- **Actual:** responde 200, descarta la `Z` y evalúa el 23 de diciembre a las 02:30, otro día y otra regla.
- **Impacto:** alto, porque la respuesta parece correcta. `toISOString()` de JavaScript siempre envía la hora en UTC, así que un cliente web puede recibir un "puedes circular" equivocado.
- **Causa probable:** el parámetro es un `LocalDateTime` leído con `ISO.DATE_TIME`, un formato que acepta el desfase y luego lo pierde.
- **Corrección:** `FechaHoraColombiaConverter` convierte a la hora de Colombia cualquier fecha que traiga zona o desfase.

## H-02: rechaza fechas válidas al final del rango

**Pasos:** consultar `ABC126` en `bogota` con `fechaHora=2200-12-31T07:00:00`.

- **Esperado:** 200, porque 2200 está dentro del rango permitido (`/api/festivos/2200` responde bien).
- **Actual:** 400 con "El año debe estar entre 1984 y 2200".
- **Causa probable:** la búsqueda de la próxima restricción avanza hasta 2201 y ahí falla el cálculo de festivos.
- **Corrección:** la búsqueda se detiene en el último año soportado y `proximaRestriccion` queda en `null`.

## H-03: errores del framework con otro formato

**Pasos:** `POST /api/pico-placa` o `GET /api/no-existe`.

- **Esperado:** `application/problem+json`, como dice el README de la API para todos los errores.
- **Actual:** `application/json` con el formato por defecto de Spring Boot (`timestamp`, `error`, `path`) y en inglés.
- **Impacto:** el cliente necesita dos formas de leer errores.
- **Causa probable:** falta activar `spring.mvc.problemdetails.enabled` o extender `ResponseEntityExceptionHandler`.
- **Corrección:** `ManejadorErrores` también atiende 404 de ruta, 405 (conserva la cabecera `Allow`) y 406, con mensajes en español.
