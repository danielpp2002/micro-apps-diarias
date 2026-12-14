# Simulador de crédito

Día 2 · **React 19 + TypeScript + Vite** · tests con **Vitest + Testing Library**

Calcula la cuota mensual y la **tabla de amortización** de un préstamo a partir de la **tasa efectiva anual (E.A.)**, que es como los bancos en Colombia publican sus tasas. Sirve para comparar ofertas de crédito de consumo, libre inversión o vehículo antes de firmar.

## Qué hace

- Convierte la tasa E.A. a tasa mes vencido (M.V.) con `(1 + EA)^(1/12) − 1`.
- Dos modalidades de pago:
  - **Cuota fija** (sistema francés): la cuota no cambia; al inicio se paga más interés.
  - **Abono constante a capital**: el capital se abona en partes iguales y la cuota baja mes a mes.
- **Abono extra mensual a capital**: muestra en cuántos meses terminas y cuánto ahorras en intereses frente a no abonar.
- Resumen: primera cuota, tasa mensual, total de intereses y total pagado, en pesos colombianos.
- Validación de datos (monto, tasa entre 0 % y 200 %, plazo entero de 1 a 480 meses).
- Descarga de la tabla en **CSV** con separador `;` y BOM UTF-8, para que Excel en español la abra bien.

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

Corre la verificación de tipos (`tsc --noEmit`) y 29 tests:

- `src/credito.test.ts`: lógica financiera con valores conocidos (1.000.000 al 1 % M.V. en 12 meses = cuota de $88.848,79), conservación del capital, encadenamiento de saldos, abono extra, CSV y formato COP.
- `src/App.test.tsx`: la interfaz como la usa una persona (escribir en los campos, cambiar la modalidad, ver errores) con Testing Library y `user-event`.

## Decisiones de diseño

- **Lógica separada de la UI**: todo el cálculo vive en `src/credito.ts` como funciones puras, así se prueba sin React y se podría reutilizar en un backend.
- **Sin redondear durante el cálculo**: se trabaja con decimales y solo se redondea a pesos al mostrar o exportar, para que la suma de los abonos dé exactamente el monto. La última cuota abona el saldo restante.
- **Estado mínimo**: un solo objeto de parámetros en `useState`; la simulación se deriva en cada render porque calcular hasta 480 filas es instantáneo y evita estados desincronizados.
- **Tests orientados al usuario**: se busca por etiqueta y rol (`getByLabelText`, `getByRole`) en vez de clases CSS, lo que además obliga a que el formulario sea accesible.
- **Sin dependencias extra**: formato de moneda con `Intl.NumberFormat('es-CO')` y CSV generado a mano.
- **Alcance**: la simulación es informativa; no incluye seguros, comisiones ni el 4x1000, y no valida contra la tasa de usura porque cambia cada mes.

## Retroalimentación

¿Encontraste un error o tienes una mejora? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
