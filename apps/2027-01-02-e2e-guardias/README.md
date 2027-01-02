# Recorrido de las guardias (Playwright)

Día 20 · **QA** · **Playwright + TypeScript**, axe-core

Cuatro apps de este repositorio, hechas en **Java, React, Angular y .NET**, se pasan datos para llevar las guardias de un equipo de soporte. Cada una tiene sus propios tests y todos pasan, pero eso no prueba que **el dinero que llega a nómina sea el correcto** cuando alguien cambió una guardia y otro atendió una falla a las 5:30 de la mañana. Esta suite sí: las enciende de verdad y las usa como las usarían las personas.

```
Turnos de soporte ──plan──> Cambio de guardia ──.ics──> Pago de guardias ──> CSV para nómina
     (Java)                     (React)                     (.NET)
                          Bitácora de guardia ──.json────────┘
                          (Angular, en el celular)
```

## Qué cubre

| Archivo | Qué comprueba |
|---|---|
| `recorrido.spec.ts` | La historia completa: la coordinación planea y cambia una guardia, a quien la tomó lo llaman dos veces, y nómina paga disponibilidad y horas extra. El CSV suma lo mismo que la pantalla. |
| `calendario.spec.ts` | El mismo plan vale igual si lo exporta Java o React, un cambio mueve dinero sin crear ni perder, deshacer devuelve el pago original, y los nombres con comas, tildes, barras o emoji llegan completos. |
| `atenciones.spec.ts` | Celular en otra zona horaria, dos archivos a la vez, el mismo archivo dos veces, una atención que cruza el fin de mes, una corregida, nombres que no coinciden y que las notas no salgan del celular. |
| `plan-siguiente.spec.ts` | El plan siguiente empieza con los saldos y el descanso que dejaron los cambios. |
| `accesibilidad.spec.ts` | WCAG 2.1 A y AA de las cuatro apps con datos, en claro y oscuro. |

**21 pruebas**, unos 20 segundos con las apps ya compiladas.

### Un hallazgo real

En [Cambio de guardia](../2026-12-30-cambio-de-guardia), cada día del calendario mostraba "10 de ene" pero su nombre accesible decía "domingo 10 de enero". Quien maneja el computador con la voz dice lo que ve, y el botón no respondía a eso (WCAG 2.5.3, nivel A). Se corrigió en el mismo commit y `accesibilidad.spec.ts` evita que vuelva.

### ¿Detectan errores de verdad?

Se introdujeron tres errores a propósito, uno a la vez, para comprobar que la suite falla:

| Error introducido | Pruebas que fallaron |
|---|---|
| El `.ics` de Cambio de guardia sale sin los cambios | El recorrido y "un cambio mueve dinero" |
| El plan siguiente ignora los cambios al pasar los saldos | "El plan siguiente" |
| La bitácora escribe la hora del celular y no la de Colombia | "Celular en Madrid" |

## Cómo ejecutarla

Enciende las apps reales, así que necesita lo mismo que ellas: **Node.js 22.22 o superior, SDK de .NET 8, JDK 17 y Maven**.

```bash
cd apps/2027-01-02-e2e-guardias
npm install
npx playwright install chromium
```

## Cómo correr los tests

```bash
npm test
```

Revisa los tipos, compila las cuatro apps (la primera vez tarda un par de minutos), las enciende con el [ecosistema](../../ecosistema/README.md), corre las pruebas y lo apaga. Si ya tienes el ecosistema encendido, usa ese.

```bash
npm run test:ui          # paso a paso, con el navegador a la vista
npm run reporte          # reporte HTML de la última ejecución
npx playwright test recorrido
```

En GitHub Actions el reporte HTML queda como artefacto, con trazas y capturas si algo falla.

## Decisiones de diseño

- **Sin simular ninguna API.** Lo que se prueba es justo el punto donde una app entrega y otra recibe. Cada archivo se descarga de una y se sube a la otra, como lo haría una persona.
- **El resultado esperado se calculó a mano**, no con el código que se prueba. La tabla con la cuenta de cada día está en [`datos/cuentas.ts`](datos/cuentas.ts).
- **Las pruebas no dependen de a quién le toca cada día.** Eso lo decide el planificador y puede mejorar. Se lee el calendario en pantalla y se exige que el pago corresponda a ese reparto.
- **Un contexto de navegador por persona.** La bitácora corre en un Pixel 7 emulado con sus propios datos, y nómina solo conoce el archivo que recibe.
- **Reloj simulado** (`page.clock`): la guardia transcurre en segundos, incluida una atención que pasa de la noche al día en un festivo, y el resultado no depende de cuándo corra el CI.
- **La semana elegida tiene todos los casos**: del 8 al 14 de enero de 2027 hay días hábiles, sábado, domingo y el festivo de Reyes.
- **Pocas pruebas y largas.** Los casos de cada regla ya están en los tests de cada app. Aquí solo va lo que ninguna puede comprobar sola.

## Límites

- Solo Chromium.
- No prueba qué pasa si una app se cae a mitad del recorrido.

## Retroalimentación

¿Falta un caso o encontraste un error? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
