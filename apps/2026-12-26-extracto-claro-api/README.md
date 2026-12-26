# Extracto claro API

API en **.NET 8 (Minimal API)** que recibe el **extracto bancario en CSV** y responde en qué se fue la plata: gasto por categoría, cobros que se repiten cada mes, posibles cobros duplicados, 4x1000, comisiones y gastos pequeños. Incluye una página en `/` para usarla sin Postman, con un extracto de ejemplo ficticio.

**El archivo se procesa en memoria y no se guarda**: no hay base de datos y no se registran los movimientos en los logs.

## Qué resuelve

Cada banco exporta distinto. La API detecta sola el formato, sin pedir configuración:

| Detecta | Acepta |
|---|---|
| Separador | Punto y coma, coma, tabulación o barra vertical |
| Encabezado | Lo busca en las primeras 20 filas, después de los datos del banco o del cliente |
| Columnas | Un valor con signo, o dos columnas de débito y crédito (cargo y abono, retiro y depósito) |
| Dinero | `1.234.567,89`, `1,234,567.89`, `$ -45.000`, `(45.000)`, `45.000-` |
| Fechas | `05/10/2026`, `2026-10-05`, `20261005`, con o sin hora, entre otros |
| Codificación | UTF-8 (con o sin BOM) y Latin-1 |

Con los movimientos calcula:

- **Ingresos, gastos y neto** por mes y en total. Los traslados entre cuentas propias y el pago de la tarjeta no cuentan como gasto, y una devolución resta de su categoría en vez de sumar como ingreso.
- **Cobros recurrentes**: tres o más cobros del mismo comercio, separados entre 25 y 35 días y con cambios de hasta 25 % entre uno y otro. Muestra el costo anual y cuánto ha cambiado el precio.
- **Posibles duplicados**: mismo comercio y mismo valor (desde $10.000) el mismo día o el siguiente.
- **Costos bancarios**, con el 4x1000 aparte.
- **Gastos hormiga**: compras de hasta $20.000 (configurable) y los comercios donde más suman.
- **Filas ignoradas**, con su línea y el motivo, para que ningún movimiento desaparezca en silencio.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/extractos/analisis` | Devuelve el análisis en JSON |
| `POST` | `/api/extractos/categorizado` | Devuelve los movimientos categorizados en CSV, listo para Excel |
| `GET` | `/api/categorias` | Lista las reglas de categorías configuradas |

Los `POST` reciben `multipart/form-data`:

| Campo | Obligatorio | Descripción |
|---|---|---|
| `archivo` | Sí | CSV de hasta 2 MB y 20.000 filas |
| `regla` | No | Regla propia `texto=Categoría`. Se puede repetir y gana a las generales |
| `umbralHormiga` | No | Valor máximo de un gasto pequeño (solo en el análisis) |

```bash
curl -X POST http://localhost:5141/api/extractos/analisis \
  -F "archivo=@src/ExtractoClaro.Api/wwwroot/ejemplo.csv" \
  -F "regla=tienda don pepe=Mercado"
```

Los errores vuelven como `400` con `ProblemDetails` e indican el campo que se debe corregir.

## Cómo ejecutarla

Requiere el [SDK de .NET 8](https://dotnet.microsoft.com/download/dotnet/8.0).

```bash
cd src/ExtractoClaro.Api
dotnet run
```

Abre http://localhost:5141 y elige **Probar con un ejemplo**.

## Cómo correr los tests

```bash
dotnet test
```

87 pruebas con **xUnit**: formatos de dinero y fecha, lectura de CSV con comillas y saltos de línea, detección de columnas, categorías, devoluciones, recurrentes, duplicados y sus límites, y pruebas de integración con `WebApplicationFactory`. Una de ellas comprueba que la suma de los movimientos leídos cuadre con el saldo final del extracto de ejemplo.

## Decisiones de diseño

- **El formato de fecha se decide con toda la columna**, no fila por fila. `03/04/2026` es ambigua, pero una columna completa casi nunca lo es. En empate gana día/mes, como se escribe en Colombia, y si se usa mes/día la respuesta lo avisa.
- **`45.000` es cuarenta y cinco mil**: es la lectura correcta en pesos. Un número con separadores incoherentes (`1.23.456`) se rechaza en vez de adivinar.
- **Categorías por palabra completa y frase más larga**: `D1` no aparece dentro de `ID123`, y `UBER EATS` gana a `UBER`. Las reglas viven en `appsettings.json`, así que agregar un comercio no exige tocar código.
- **Comercio estable**: para comparar cobros se quitan las palabras con tres o más dígitos, que suelen ser referencias (`NETFLIX.COM 402935` y `NETFLIX.COM 519220` son el mismo comercio).
- **CSV de salida protegido contra inyección de fórmulas**: una descripción que empieza por `=`, `+`, `-` o `@` se exporta con un apóstrofo para que Excel no la ejecute.
- **`decimal` en todo el cálculo**, sin errores de punto flotante.
- **Dominio separado de HTTP**: el análisis recibe texto y devuelve un resultado, sin depender de ASP.NET.

## Límites

- Los duplicados y los recurrentes son **pistas para revisar**. Dos compras iguales el mismo día pueden ser reales, y tres cafés separados por un mes pueden parecer una suscripción.
- No lee PDF ni Excel: hay que exportar el extracto en CSV.
- El formato se probó con archivos construidos para los tests, no con extractos reales de cada banco. Si el tuyo no se lee, cuéntalo en un issue **solo con los encabezados y datos inventados**.

## Retroalimentación

¿Tu banco usa otro formato o falta una categoría? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
