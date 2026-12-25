# Reunión justa

Día 12 · **React 19 + TypeScript + Vite** · tests con **Vitest + Testing Library**

En un equipo remoto con gente en Bogotá, Madrid y Bengaluru casi nunca hay una hora perfecta, y suele terminar madrugando siempre la misma persona. Esta app busca el horario que menos molesta, avisa cuándo el horario de verano va a mover la reunión y puede **rotar la hora cada semana** para repartir la carga.

## Qué hace

- Equipo de hasta **8 personas**, cada una con su ciudad (22 disponibles) y su jornada. La primera es quien organiza y define el día.
- **Puntos de molestia** por cada cuarto de hora de reunión, según la hora local de cada persona:

  | Momento | Puntos |
  |---|---|
  | En jornada | 0 |
  | Hasta 2 horas antes o después de la jornada | 1 |
  | Tiempo libre o fin de semana | 2 |
  | Entre las 22:00 y las 7:00 | 4 |

- **Tres sugerencias** que no se cruzan entre sí, más la opción de elegir cualquier media hora del día.
- **Mapa del día** con la hora local de cada persona, con color, símbolo y texto para lector de pantalla.
- **Serie semanal** de 4 a 26 semanas, a hora fija o rotativa, con la molestia acumulada de cada persona.
- **Aviso de cambios de hora**: "Desde el lun 29 mar, Líder técnico (Madrid) pasa de UTC+1 a UTC+2".
- **Exporta a `.ics`** para Google Calendar, Outlook o Apple Calendar, con la hora local de cada persona en la descripción.
- Recuerda el equipo en el navegador (`localStorage`).

## Cómo ejecutarla

Requiere Node.js 22 o superior.

```bash
npm install
npm run dev
```

Abre http://localhost:5173.

## Cómo correr los tests

```bash
npm test
```

Corre la verificación de tipos (`tsc --noEmit`) y 63 tests:

- `src/zonas.test.ts`: desfases con y sin horario de verano, el instante exacto del cambio, horas que no existen y horas que ocurren dos veces.
- `src/reuniones.test.ts`: límites de cada franja, días de 23 y 25 horas, sugerencias y reparto de la carga al rotar.
- `src/calendario.test.ts`: eventos en UTC, textos escapados y líneas de máximo 75 octetos.
- `src/App.test.tsx`: la interfaz como la usa una persona, incluidos datos inválidos y datos guardados dañados.

## Decisiones de diseño

- **Sin librerías de fechas**: `src/zonas.ts` usa la base de zonas horarias del navegador (`Intl`), así que no hay que actualizar un paquete cuando un país cambia sus reglas.
- **Primero la persona más afectada**: los horarios se ordenan por los puntos de quien peor queda y después por el total. Ordenar solo por el total sacrificaría a una persona para que el resto esté cómodo.
- **Rotación voraz**: cada semana se elige el horario que deja más bajo el acumulado de quien más carga lleva. No garantiza el óptimo global, pero es fácil de explicar y, si existe una hora buena para todos, no rota.
- **La hora fija es la de quien organiza**: es como funcionan los calendarios. Por eso, cuando otro país cambia de hora, a esas personas se les mueve la reunión y la app lo avisa.
- **Un evento por semana y en UTC** en el `.ics`, en lugar de una regla de repetición: sirve también para la serie rotativa y no exige describir cada zona horaria en el archivo.
- **Reglas en funciones puras**: la interfaz solo pinta, y la hora actual entra como propiedad para que los tests no dependan del día en que corren.
- **Alcance**: no tiene en cuenta festivos, supone fin de semana sábado y domingo, y no admite jornadas que cruzan la medianoche.

## Retroalimentación

¿Encontraste un error o tienes una mejora? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
