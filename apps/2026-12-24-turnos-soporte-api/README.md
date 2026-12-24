# Turnos de soporte (API)

**Día 11** · Java 17 · Spring Boot 4.2 · Bean Validation · JUnit 5 · MockMvc

Planifica las guardias de un equipo de soporte y las reparte **por puntos, no por cantidad**: una guardia en Navidad pesa más que un martes. Tiene en cuenta los festivos de Colombia, las vacaciones, el descanso entre guardias y lo que cada persona hizo de más o de menos en el plan anterior. El resultado se exporta a **iCalendar (.ics)** para Google Calendar, Outlook o Apple.

> Reparte turnos de disponibilidad; no revisa jornada máxima, recargos ni otras normas laborales.

## Qué hace

- Guardias de 24 horas, una persona por día, con hora de cambio configurable (hora de Colombia).
- Puntos por tipo de día: hábil 1, sábado 2, domingo o festivo 3 (configurables).
- Deja sin cubrir **el mínimo de días posible** y explica por qué no pudo cada persona.
- Cuota proporcional a los días disponibles: quien sale a vacaciones no vuelve debiendo guardias.
- Saldo que pasa de un plan al siguiente para compensar a quien hizo de más.
- Calendario de todo el equipo o de una sola persona, y una página web sencilla en `/`.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/planes` | Calcula el plan y devuelve guardias, resumen por persona y días sin cubrir |
| POST | `/api/planes/ical?persona=Ana` | Mismo cuerpo; devuelve el archivo `.ics`. Sin `persona` incluye a todo el equipo |

Solo son obligatorios `equipo`, `inicio`, `fin` y el `nombre` de cada persona. Límites: 92 días, 15 personas y descanso de 0 a 3 días. En [`ejemplo.json`](ejemplo.json) hay una solicitud completa.

Una fila del `resumen` de ese ejemplo:

```json
{
  "persona": "Luis",
  "guardias": 5,
  "habiles": 3,
  "sabados": 0,
  "domingosFestivos": 2,
  "puntos": 9,
  "cuota": 9.88,
  "saldoPrevio": 1.5,
  "saldoFinal": 0.62,
  "ultimaGuardia": "2027-01-05"
}
```

Para el siguiente plan, envía `saldoFinal` como `saldoPrevio` y también `ultimaGuardia`, así el descanso se respeta entre planes.

Los errores usan `application/problem+json` (RFC 9457) con mensajes en español y la lista de campos inválidos.

## Cómo ejecutarla

Necesitas JDK 17 o superior y Maven.

```bash
cd apps/2026-12-24-turnos-soporte-api
mvn spring-boot:run
```

Abre http://localhost:8080 para la página web, o prueba la API:

```bash
curl http://localhost:8080/api/planes -H "Content-Type: application/json" -d @ejemplo.json
curl http://localhost:8080/api/planes/ical -H "Content-Type: application/json" -d @ejemplo.json -o guardias.ics
```

## Cómo correr los tests

```bash
mvn test
```

101 pruebas:

- `AsignadorTest`: 60 casos generados con semilla fija se comparan con **fuerza bruta**, tanto en días cubiertos como en equilibrio.
- `PlanificadorTest`: festivos, descanso, vacaciones, saldos, días sin cubrir, validaciones y el caso más grande permitido.
- `ExportadorICalTest`: horas en UTC, UID estable, escape y plegado de líneas con tildes y emojis.
- `PlanControllerTest` (MockMvc): endpoints, valores por defecto y errores por campo.
- `FestivosColombiaTest`: los 18 festivos de 2026, Semana Santa y traslados al lunes.

## Decisiones de diseño

- **Cobertura exacta con programación dinámica.** Elegir cada día a quien menos lleva falla cuando mañana solo puede esa persona. Aquí se calcula primero, de atrás hacia adelante, el mínimo de días sin cubrir para cada combinación de guardias recientes.
- **Equilibrio con búsqueda local.** Desde 200 repartos iniciales se reasignan e intercambian guardias mientras baje la suma de saldos al cuadrado. Iguala el óptimo en los casos pequeños de las pruebas; en planes grandes da un buen reparto, sin garantía de que sea el mejor posible.
- **Mismo pedido, mismo plan.** La búsqueda usa una semilla fija, así que el JSON y el `.ics` siempre coinciden.
- **API sin estado.** No guarda datos de personas; el saldo viaja en la solicitud y no hace falta base de datos.
- **Núcleo sin fechas ni Spring.** `Asignador` trabaja con índices y `Planificador` traduce fechas y nombres, lo que permite compararlo con fuerza bruta.
- **UID estable en el calendario.** Depende del equipo y del día, no de la persona, para que la guardia conserve su identidad si cambia el responsable.
- **Cada app es independiente**, por eso el cálculo de festivos se copió de la API de pico y placa en vez de compartir una librería.

## Retroalimentación

¿Encontraste un error o le falta una regla a tu equipo? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
