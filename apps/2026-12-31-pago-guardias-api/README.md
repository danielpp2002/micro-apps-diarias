# Pago de guardias API

Día 18 · **.NET 8 (Minimal API)** · tests con **xUnit**

Recibe el **calendario de guardias en `.ics`** y calcula cuánto se le paga a cada persona: las horas que estuvo disponible, con la tarifa de la empresa, y lo que atendió fuera de su jornada, como **hora extra con los recargos vigentes en Colombia ese día**.

Completa el recorrido de las guardias: [Turnos de soporte](../2026-12-24-turnos-soporte-api) hace el plan, [Cambio de guardia](../2026-12-30-cambio-de-guardia) lo ajusta y esta API lo paga. Lee el `.ics` de las dos, y también el de Google Calendar u Outlook si los eventos se llaman `Guardia: Nombre`.

![Pago de tres personas con el detalle de disponibilidad y horas extra](docs/captura.png)

**Nada se guarda**: el calendario y los salarios se procesan en memoria y no van a los logs.

## Qué calcula

- **Disponibilidad** por día hábil, sábado y domingo o festivo. No cuenta la jornada ordinaria, que ya está en el salario, ni el tiempo atendido, que se paga como extra.
- **Horas extra** separadas en diurnas y nocturnas, y en días ordinarios y domingos o festivos, con festivos calculados.
- **Corte de nómina**: con `desde` y `hasta`, una guardia que cruza el fin de mes se reparte entre los dos periodos.
- **Avisos** para revisar: más de 2 horas extra en un día o 12 en una semana, guardias que se cruzan, o tiempo atendido fuera de una guardia.
- **Atenciones desde archivo**: la página recibe los de [Bitácora de guardia](../2027-01-01-bitacora-guardia), uno por persona, y no repite las que ya están.
- **Eventos ignorados**, cada uno con su motivo, para que ninguna guardia quede sin pagar en silencio.

### Reglas cargadas

| Desde | Horas del mes | Empieza la noche | Recargo dominical y festivo |
|---|---|---|---|
| 2025-07-15 | 220 | 21:00 | 80 % |
| 2025-12-25 | 220 | 19:00 | 80 % |
| 2026-07-01 | 220 | 19:00 | 90 % |
| 2026-07-15 | 210 | 19:00 | 90 % |
| 2027-07-01 | 210 | 19:00 | 100 % |

La hora extra diurna suma 25 % y la nocturna 75 %; en domingo o festivo se agrega el recargo de la tabla. Salen del Código Sustantivo del Trabajo, la Ley 2101 de 2021 (jornada de 42 horas) y la Ley 2466 de 2025 (reforma laboral), consultadas el 31 de diciembre de 2026 en [Siempre al Día](https://siemprealdia.co/colombia/derecho-laboral/horas-extra-y-recargos-nocturnos/) y [Alegra](https://blog.alegra.com/colombia/horas-extras-y-recargos-en-colombia/).

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/pagos` | Calcula el pago de cada persona |
| `POST` | `/api/pagos/csv` | Lo mismo en CSV, una fila por concepto, para nómina |
| `POST` | `/api/calendarios` | Dice qué guardias y personas hay en un `.ics` |
| `GET` | `/api/normas` | Muestra las reglas cargadas |

```json
{
  "calendario": "BEGIN:VCALENDAR...",
  "desde": "2026-12-01",
  "hasta": "2026-12-31",
  "tarifas": { "habil": 3000, "sabado": 4000, "domingoFestivo": 5000 },
  "jornada": { "inicio": "08:00", "fin": "17:00", "incluyeSabado": false },
  "personas": [{ "nombre": "Ana", "salarioMensual": 4200000 }],
  "atenciones": [{ "persona": "Ana", "inicio": "2026-12-27T18:30", "fin": "2026-12-27T20:00" }]
}
```

Solo `calendario` y `tarifas` son obligatorios. El salario hace falta para quien tenga atenciones. Los errores responden `400` con `ProblemDetails` y el campo que se debe corregir.

## Cómo ejecutarla

Requiere el [SDK de .NET 8](https://dotnet.microsoft.com/download/dotnet/8.0).

```bash
cd src/PagoGuardias.Api
dotnet run
```

Abre http://localhost:5151 y elige **Probar con un ejemplo**. O enciéndela con las otras apps de guardias, desde la raíz del repositorio:

```bash
node ecosistema/iniciar.mjs --solo turnos,guardias,pago-guardias
```

## Cómo correr los tests

```bash
dotnet test
```

91 pruebas:

- `LectorCalendarioTests`: zonas horarias, días completos, duraciones, líneas partidas, alarmas y cada motivo para ignorar un evento.
- `LiquidadorTests`: valores calculados a mano, límites de la noche, cada cambio de norma, corte de mes y topes de horas extra.
- `ReglasTests`: festivos, operaciones con intervalos, validación de la configuración y CSV.
- `ApiTests` (`WebApplicationFactory`): los endpoints con la configuración real y los errores de cada campo.

## Decisiones de diseño

- **Partir el tiempo donde algo cambia.** Cada guardia se corta en medianoche, inicio y fin de la noche, y entrada y salida de la jornada. Dentro de cada tramo todo es constante, así que el cálculo es una multiplicación y no una lista de casos especiales.
- **Las normas son datos con fecha**, en `appsettings.json`. Una guardia del 14 al 15 de julio de 2026 usa las dos reglas. Si la tabla queda incompleta, la app no arranca.
- **Los intervalos se unen antes de sumar.** Importar el calendario dos veces no paga dos veces.
- **Cada concepto se redondea al peso y el total suma esos valores**, para que la cuenta cuadre con lo que se ve.
- **CSV protegido contra fórmulas**: los nombres vienen de un archivo ajeno, y uno que empiece por `=` no se ejecuta en Excel.

## Límites

- **Es una estimación, no asesoría legal.** La ley no fija una tarifa de disponibilidad: si se debe pagar, y cuánto, depende de lo pactado y de qué tanto limita la vida de la persona.
- Todo lo atendido fuera de la jornada se trata como hora extra, es decir, supone que la persona ya completó su jornada semanal. No aplica a cargos de dirección, confianza y manejo ni a salario integral.
- No calcula descansos compensatorios ni aportes, y no expande eventos repetidos (`RRULE`): los informa como ignorados.

## Retroalimentación

¿Encontraste un error o tu empresa paga las guardias de otra forma? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml), sin salarios ni nombres reales.
