# Liquidación de prestaciones API

API en **.NET 8 (Minimal API)** que liquida las prestaciones sociales de un trabajador en Colombia a una fecha de corte: **cesantías, intereses sobre cesantías, prima de servicios y vacaciones pendientes**. Incluye un formulario web sencillo en `/` para probarla sin Postman.

> Uso educativo. Los valores legales (salario mínimo y auxilio de transporte) se configuran por año en `appsettings.json`; verifica siempre con tu área de nómina.

## Qué calcula

| Concepto | Fórmula | Periodo |
|---|---|---|
| Cesantías | base × días / 360 | Del 1 de enero (o la fecha de ingreso) al corte |
| Intereses sobre cesantías | cesantías × días × 12 % / 360 | Mismo periodo de las cesantías |
| Prima de servicios | base × días / 360 | Semestre en curso (enero-junio o julio-diciembre) |
| Vacaciones pendientes | salario / 30 × días pendientes | Toda la relación laboral, 15 días por año menos los disfrutados |

- **Base de prestaciones** = salario + auxilio de transporte, si el salario no supera 2 SMMLV. Las vacaciones se liquidan sin auxilio.
- **Salario integral** (mínimo 13 SMMLV): ya trae el factor prestacional, así que solo se liquidan vacaciones.
- Los días se cuentan con **año comercial de 360 días** (meses de 30 días; el último día de febrero cuenta como día 30).
- Valida: salario no inferior al mínimo del año, salario integral ≥ 13 SMMLV, fecha de corte posterior al ingreso, año con parámetros configurados.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/liquidaciones` | Calcula la liquidación |
| `GET` | `/api/parametros` | Lista los años configurados |
| `GET` | `/api/parametros/{anio}` | Salario mínimo y auxilio de un año (404 si no existe) |

Ejemplo:

```bash
curl -X POST http://localhost:5129/api/liquidaciones \
  -H "Content-Type: application/json" \
  -d '{"fechaIngreso":"2026-01-01","fechaCorte":"2026-12-31","salarioMensual":1750905,"diasVacacionesDisfrutadas":0}'
```

Respuesta (resumida): cesantías $2.000.000, intereses $240.000, prima $1.000.000, vacaciones $875.453, **total $4.115.453**, con el detalle de días, base y fórmula de cada concepto. Los errores de validación vuelven como `400` con `ProblemDetails` y los mensajes agrupados por campo.

## Cómo ejecutarla

Requiere el [SDK de .NET 8](https://dotnet.microsoft.com/download/dotnet/8.0).

```bash
cd src/LiquidacionPrestaciones.Api
dotnet run
```

Abre http://localhost:5129 para usar el formulario.

## Cómo correr los tests

```bash
dotnet test
```

25 pruebas con **xUnit**: el conteo de días 360, los casos de cálculo (con y sin auxilio, salario integral, ingreso de años anteriores, vacaciones disfrutadas de más) y pruebas de integración de los endpoints con `WebApplicationFactory`.

## Decisiones de diseño

- **Dominio separado de HTTP**: `CalculadoraPrestaciones` no sabe nada de ASP.NET, por eso se prueba con tests unitarios rápidos; los endpoints solo traducen a `200`/`400`/`404`.
- **`decimal` para dinero** y redondeo a pesos por concepto con `MidpointRounding.AwayFromZero`, como se hace en nómina, para que el total cuadre con la suma de las líneas.
- **Parámetros legales en configuración**: cuando salga el decreto del salario mínimo de un año nuevo se agrega una entrada en `appsettings.json` sin tocar código. El de 2026 está marcado como transitorio (Decreto 0159 de 2026).
- **Cesantías del año en curso**: se asume que las de años anteriores ya se consignaron al fondo, que es lo normal en una relación vigente.
- **Cada concepto explica su fórmula** en la respuesta, para que la persona entienda de dónde sale cada valor.

## Retroalimentación

¿Encontraste un error de cálculo o quieres un concepto nuevo (por ejemplo, indemnización por despido sin justa causa)? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
