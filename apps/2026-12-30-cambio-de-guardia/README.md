# Cambio de guardia

Día 17 · **React 19 + TypeScript + Vite** · tests con **Vitest + Testing Library**

"No puedo el domingo, ¿quién me cambia?" Esta app responde esa pregunta para un equipo de soporte: eliges la guardia y muestra con quién se puede intercambiar **sin romper el descanso ni las ausencias**, empezando por los cambios que dejan al equipo más equilibrado.

El plan inicial lo calcula la API de [Turnos de soporte](../2026-12-24-turnos-soporte-api) (día 11). Esta app se encarga de lo que pasa después, cuando la vida cambia el plan.

![Calendario de guardias con las opciones para cambiar una](docs/captura.png)

## Qué hace

- **Calendario del equipo** con festivos, fines de semana, días sin cubrir y quién está de guardia ahora.
- **Dos formas de cambiar**: intercambiar una guardia por otra, o que alguien la tome sin devolver nada.
- **Explica los "no"**: "Ana no está ese día (vacaciones)", "Luis quedaría sin descanso por otra guardia cercana".
- **Saldos al día**: puntos hechos de más o de menos por persona, comparados con el plan original.
- **Mensaje listo para el chat** del equipo y opción de deshacer el último cambio.
- **Exporta a `.ics`** todo el equipo o una sola persona, ya con los cambios.
- **Plan siguiente**: lleva los saldos y las últimas guardias a la API, para compensar a quien hizo de más.

## Cómo ejecutarla

Requiere Node.js 22 o superior. Abre con un plan de ejemplo, así que se puede probar sin la API:

```bash
npm install
npm run dev
```

Abre http://localhost:5173. Para crear planes propios, enciende también la API en otra terminal (JDK 17 y Maven):

```bash
cd ../2026-12-24-turnos-soporte-api
mvn spring-boot:run
```

O enciende las dos juntas con el [ecosistema](../../ecosistema/README.md), desde la raíz del repositorio, y abre http://localhost:5100/apps/guardias/:

```bash
node ecosistema/iniciar.mjs --solo guardias,turnos
```

## Cómo correr los tests

```bash
npm test
```

Corre la verificación de tipos (`tsc --noEmit`) y 58 tests:

- `src/guardias.test.ts`: reglas de descanso y ausencias, orden de las opciones y saldos iguales a los de la API. Además, revisa con otra implementación de las reglas todas las opciones de cada día del ejemplo.
- `src/fechas.test.ts`: guardia en curso según la hora de cambio y fechas al cambiar de año.
- `src/ics.test.ts`: eventos en UTC, identificadores estables y líneas de máximo 75 octetos.
- `src/App.test.tsx`: la interfaz como la usa una persona, incluidos errores de la API y datos guardados dañados.

## Decisiones de diseño

- **El plan original no se toca.** Se guardan el plan y la lista de cambios, y el calendario sale de aplicar unos sobre otro. Deshacer es quitar el último, y siempre se puede comparar con el original.
- **Se valida el resultado, no el movimiento.** Cada opción se aplica y después se revisan las reglas. Así aparece un caso fácil de pasar por alto: dos personas con guardias seguidas sí pueden intercambiarlas, aunque ninguna pueda tomar la de la otra sin entregar la suya.
- **El mismo criterio de equilibrio que la API**: la suma de los saldos al cuadrado. A igual equilibrio, se ofrece primero la fecha más cercana.
- **Una guardia por hacer no se cambia por una que ya pasó.** Las pasadas sí se pueden corregir, para registrar quién la hizo de verdad.
- **El `.ics` se genera en el navegador**, porque la API vuelve a calcular el plan y no conoce los cambios. Sus eventos tienen identificadores distintos a los de la API: importa uno de los dos calendarios, no ambos.
- **Alcance**: los datos viven en el navegador de quien coordina, no hay cuentas ni aprobación de la otra persona, y no revisa normas laborales.

## Retroalimentación

¿Encontraste un error o tienes una mejora? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
