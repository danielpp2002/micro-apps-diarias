# Comparador de ofertas de empleo

Día 7 · **React 19 + TypeScript + Vite** · tests con **Vitest + Testing Library**

Cuando llegan dos o tres ofertas, comparar solo el salario engaña: un contrato por prestación de servicios de $3.200.000 puede dejar menos que uno laboral de $2.500.000, y una oferta presencial puede salir más cara que una remota que paga un poco menos. Esta app pone hasta **4 ofertas** lado a lado y calcula **cuánto te queda de verdad al año** con las reglas colombianas de 2026.

## Qué hace

- Tres tipos de contrato:
  - **Laboral**: salud 4 % y pensión 4 %, auxilio de transporte hasta 2 mínimos, prima, cesantías (con el auxilio en la base), intereses de cesantías del 12 % y 15 días hábiles de vacaciones pagadas.
  - **Salario integral**: mínimo 13 SMMLV, cotiza sobre el 70 %, sin prestaciones ni auxilio.
  - **Prestación de servicios**: el contratista paga salud 12,5 %, pensión 16 % y ARL riesgo I (0,522 %) sobre el 40 % de los honorarios, sin prestaciones ni vacaciones.
- **Fondo de Solidaridad Pensional** desde 4 SMMLV (1 % y hasta 2 % desde 20 SMMLV) y tope de cotización de 25 SMMLV.
- **Costo de ir a la oficina**: días presenciales por semana × transporte por día × 52/12.
- Beneficios mensuales no salariales (bonos de alimentación, auxilios).
- Tabla ordenada de mejor a peor, ganadora resaltada, diferencia anual con la mejor y aviso de empate.
- Validación por oferta (mínimo legal, 13 mínimos para integral, días de 0 a 7) sin bloquear las demás.
- Guarda las ofertas en el navegador (`localStorage`) para no perderlas al recargar.

Valores 2026: SMMLV $1.750.905 y auxilio de transporte $249.095 (Decreto 0159 de 2026).

## Cómo ejecutarla

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev
```

Abre http://localhost:5173.

## Cómo correr los tests

```bash
npm test
```

Corre la verificación de tipos (`tsc --noEmit`) y 39 tests:

- `src/ofertas.test.ts` (29): cálculo con valores conocidos (2.500.000 laboral con 3 días presenciales a $6.400 = $35.418.821 al año), límites del auxilio en 2 mínimos, tabla del fondo de solidaridad, tope de 25 SMMLV, base del 70 % del integral, base del 40 % y mínimo de cotización del contratista, validaciones y orden de la comparación.
- `src/App.test.tsx` (10): la interfaz como la usa una persona: escribir ofertas, ver la ganadora, empates, errores, agregar y quitar ofertas y recuperar lo guardado.

## Decisiones de diseño

- **Reglas en funciones puras** (`src/ofertas.ts`): la UI solo pinta; el cálculo se prueba sin React y los parámetros del año están en un solo objeto (`PARAMETROS_2026`) para actualizarlos en enero.
- **Comparar por ingreso anual**: la prima y las cesantías llegan una o dos veces al año, así que el número que manda es el anual; el "equivalente mensual" lo traduce a una cifra fácil de comparar.
- **Las ofertas inválidas no rompen la comparación**: se muestran sus errores y se excluyen de la tabla, mientras las demás siguen calculándose.
- **Sin redondeo intermedio**: se redondea a pesos solo al mostrar.
- **Tests por etiqueta y rol**: cada campo tiene un nombre accesible único ("Salario … de la oferta 2"), lo que hace la app usable con lector de pantalla y los tests resistentes a cambios de estilo.
- **Alcance**: es una estimación. No calcula retención en la fuente, aportes voluntarios ni beneficios en especie. Usa las tarifas del fondo de solidaridad de la Ley 797 de 2003, vigentes en 2026; si la reforma pensional (Ley 2381 de 2024) entra a regir, basta con cambiar `porcentajeSolidaridad`.

## Retroalimentación

¿Encontraste un error o tienes una mejora? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
