# ¿Tengo pico y placa? (API)

**Día 6** · Java 17 · Spring Boot 3.4 · JUnit 5 · MockMvc

Motor de reglas de pico y placa **configurable por ciudad**: dada una placa, una ciudad y una fecha y hora, responde si el vehículo puede circular, en qué franjas aplica la restricción, cuál es la próxima fecha con restricción y qué días del mes le toca. Los festivos de Colombia se calculan solos para cualquier año (Ley Emiliani y Pascua), sin depender de servicios externos.

> Las reglas incluidas son **ejemplos**. La de Bogotá sigue el esquema par/impar para particulares, pero las normas cambian por decreto: verifica la vigente en la Secretaría de Movilidad y ajusta `application.yml`. "Villa Ejemplo" es una ciudad inventada para mostrar otros esquemas.

## Qué hace

- Reconoce placas de **carro** (`ABC123`) y **moto** (`ABC12D`), con o sin espacios, guiones o minúsculas.
- Dos esquemas de reglas:
  - `PARIDAD_DIA`: los días pares del mes restringen unos dígitos y los impares otros (como Bogotá).
  - `DIA_SEMANA`: cada día de la semana restringe dígitos fijos.
- Una o varias **franjas horarias** por regla (por ejemplo 6:30-8:30 y 17:30-19:30). El inicio cuenta y el fin no.
- Reglas por tipo de vehículo, con el **último o el primer dígito** de la placa y días de la semana configurables (por ejemplo motos también los sábados).
- **Festivos** exentos, salvo que la regla diga lo contrario.
- Calendario del mes con los días restringidos y una página web sencilla en `/`.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/ciudades` | Ciudades configuradas y tipos de vehículo con regla |
| GET | `/api/pico-placa?ciudad=bogota&placa=ABC126&fechaHora=2026-12-22T07:00:00` | Consulta puntual. Sin `fechaHora` usa la hora actual de Colombia; si trae zona o desfase (`Z`, `-05:00`) la convierte |
| GET | `/api/pico-placa/calendario?ciudad=bogota&placa=ABC126&mes=2026-12` | Días del mes con restricción |
| GET | `/api/festivos/2026` | Festivos de Colombia de un año |

Ejemplo de respuesta:

```json
{
  "ciudad": "Bogotá",
  "placa": "ABC126",
  "tipoVehiculo": "CARRO",
  "digitoEvaluado": 6,
  "fechaHora": "2026-12-22T07:00:00",
  "diaSemana": "martes",
  "festivo": null,
  "restriccionHoy": true,
  "franjas": ["06:00-21:00"],
  "puedeCircular": false,
  "mensaje": "La placa ABC126 NO puede circular en este momento (restricción 06:00-21:00)",
  "proximaRestriccion": "2026-12-24"
}
```

Los errores usan `application/problem+json` (RFC 7807) con mensajes en español: 404 para una ciudad o ruta que no existe, 400 para placas, fechas o parámetros inválidos, 405 para métodos no permitidos y 406 si se pide un formato distinto de JSON.

## Cómo ejecutarla

Necesitas JDK 17 o superior y Maven.

```bash
cd apps/2026-12-20-pico-placa-api
mvn spring-boot:run
```

Abre http://localhost:8080 para la página web, o prueba la API:

```bash
curl "http://localhost:8080/api/pico-placa?ciudad=bogota&placa=ABC126"
```

## Cómo correr los tests

```bash
mvn test
```

59 pruebas:

- `FestivosColombiaTest`: los 18 festivos de 2026, Semana Santa de varios años y traslado al lunes.
- `PlacaTest`: normalización, carros, motos y formatos inválidos.
- `MotorPicoPlacaTest`: paridad, límites de la franja, festivos, fines de semana, dos franjas, primer dígito de motos, calendario, próxima restricción y validación de la configuración.
- `PicoPlacaControllerTest` (MockMvc): endpoints con la configuración real de `application.yml`, reloj fijo, zonas horarias y errores.

## Decisiones de diseño

- **Las reglas viven en configuración, no en código.** `PicoPlacaProperties` es un `record` enlazado con `@ConfigurationProperties`; cuando sale un decreto nuevo basta con editar `application.yml`. El motor no conoce ninguna ciudad.
- **Falla al arrancar si la configuración está mal** (franja invertida, dígitos fuera de 0-9, esquema sin dígitos). Es mejor que la app no inicie a que responda mal en producción.
- **Festivos calculados, no quemados.** Se usa el algoritmo de Meeus/Jones/Butcher para el domingo de Pascua y la regla del "siguiente lunes" de la Ley Emiliani, con caché por año.
- **Reloj inyectable** (`java.time.Clock` en zona `America/Bogota`): la hora "actual" no depende de la zona del servidor y los tests la fijan sin trucos.
- **Franjas semiabiertas** `[inicio, fin)`: a las 21:00 en punto ya se puede circular, y no hay ambigüedad entre dos franjas seguidas.

## Retroalimentación

¿Encontraste un error o una regla que no se puede expresar? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
