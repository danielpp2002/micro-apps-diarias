# Bitácora de guardia (Angular)

Te llaman a las 3 de la mañana porque algo falló. Tocas **Empezar atención**, resuelves, y la app deja listas las dos cosas que te van a pedir después: **la nota para quien recibe la guardia** y **las horas para nómina**.

![Resumen de una semana de guardia con la nota de entrega](docs/captura.png)

## Qué hace

- **Cronómetro de un toque**: no pide nada para empezar ni para terminar. Lo que falte queda en una lista para completarlo de día.
- **Sigue contando** aunque cierres la página o se apague el celular, y avisa si parece que olvidaste detenerlo.
- **Registro corregible**: agrega a mano una atención que ya pasó. No deja guardar dos que se crucen.
- **Nota de entrega en Markdown**: primero lo pendiente, después lo demás y al final las alertas que solo hicieron ruido.
- **Qué servicio te quita más sueño**: atenciones, tiempo, noches interrumpidas y falsas alarmas de cada uno.
- **Archivo para nómina** que recibe [Pago de guardias](../2026-12-31-pago-guardias-api) para calcular las horas extra.
- Modo oscuro según el sistema, pensado para usarla de noche.

## Cómo ejecutarla

Requisitos: Node.js 22.22 o superior.

```bash
cd apps/2027-01-01-bitacora-guardia
npm install
npm start
```

Abre http://localhost:4200. Para usarla con la app que calcula el pago, desde la raíz del repositorio (requiere también el SDK de .NET 8):

```bash
node ecosistema/iniciar.mjs --solo bitacora,pago-guardias
```

## Cómo correr los tests

```bash
npm test
```

79 tests con Vitest en jsdom:

- `tiempo.spec.ts`, `atencion.spec.ts` y `resumen.spec.ts`: hora de Colombia, redondeo, cruces, noches y nota de entrega.
- `nomina.spec.ts`: la descarga es igual a [`contrato/atenciones.json`](contrato/atenciones.json).
- `bitacora.spec.ts`: recarga en plena atención, cronómetro olvidado, otra pestaña abierta y datos dañados.
- `app.spec.ts`: los recorridos completos desde el DOM.

## Decisiones de diseño

- **Se guarda la hora de inicio, no un contador.** El tiempo es una resta contra el reloj, así que una recarga o una pestaña dormida no lo afectan.
- **Siempre en hora de Colombia**, aunque el celular esté en otra zona, porque con esa hora se liquida.
- **Minutos completos y sin cruces.** Dos llamadas dentro del mismo minuto quedarían una sobre otra y la API de pagos las rechazaría; la segunda se corre al minuto siguiente.
- **Un contrato compartido entre dos apps.** Aquí un test exige que la descarga sea igual al archivo del contrato, y el CI del ecosistema le envía ese mismo archivo a la API real. Si alguna de las dos cambia el formato, falla.
- **La nómina recibe solo nombre y horas.** El motivo y las notas pueden tener información interna y no hacen falta para pagar.
- **Un archivo y no un enlace**, porque cada persona lleva su bitácora en su celular. Pago de guardias acepta varios a la vez y no repite los que ya tiene.

## Limitaciones conocidas

- Los datos viven en este navegador. Si lo borras, se pierden.
- Una bitácora es de una sola persona.
- "Noche interrumpida" mide descanso, entre las 22:00 y las 6:00. No es la jornada nocturna legal, que aplica Pago de guardias.

## Retroalimentación

¿Encontraste un error o tienes una mejora? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
