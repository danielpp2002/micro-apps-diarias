# Indemnización por despido API

API en **.NET 8 (Minimal API)** que calcula la **indemnización por despido sin justa causa** en Colombia según el artículo 64 del Código Sustantivo del Trabajo (modificado por la Ley 789 de 2002), para contratos **a término indefinido, a término fijo y por obra o labor**. Incluye un formulario web en `/` para probarla sin Postman.

> Uso educativo. Confirma siempre tu caso con un abogado laboral o con el Ministerio del Trabajo.

## Qué calcula

| Contrato | Regla | Ejemplo |
|---|---|---|
| Indefinido, salario < 10 SMMLV | 30 días de salario por el primer año (o fracción) + 20 días por cada año siguiente, proporcional por fracción | 2 años y 6 meses → 30 + 20 × 540/360 = **60 días** |
| Indefinido, salario ≥ 10 SMMLV | 20 días por el primer año + 15 días por cada año siguiente, proporcional | 3 años → 20 + 15 × 2 = **50 días** |
| Término fijo | Salarios del tiempo que faltaba para el vencimiento pactado | Despedido el 30 de septiembre con contrato hasta el 31 de diciembre → **90 días** |
| Obra o labor | Salarios del tiempo que faltaba para terminar la obra, **mínimo 15 días** | Faltaban 5 días → **15 días** |

- **Salario diario** = salario mensual / 30. El valor final se redondea al peso.
- El tope de 10 SMMLV se compara con el salario mínimo del **año de la terminación** (configurado en `appsettings.json`).
- **Con justa causa** (art. 62 CST) la indemnización es cero, y la respuesta lo explica.
- Si la persona tenía **10 años o más de servicio al 27 de diciembre de 2002**, la respuesta avisa que puede aplicar el régimen de transición de la Ley 789 (tabla anterior, más favorable). El cálculo usa la tabla actual.
- Valida: salario no inferior al mínimo, terminación posterior al ingreso, fecha pactada obligatoria en fijo y obra, y que un contrato fijo no haya vencido ya (en ese caso no hay despido que indemnizar).

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/indemnizaciones` | Calcula la indemnización |
| `GET` | `/api/salario-minimo` | Lista los años configurados |
| `GET` | `/api/salario-minimo/{anio}` | Salario mínimo de un año (404 si no existe) |

Ejemplo:

```bash
curl -X POST http://localhost:5131/api/indemnizaciones \
  -H "Content-Type: application/json" \
  -d '{"tipoContrato":"Indefinido","fechaIngreso":"2023-07-01","fechaTerminacion":"2025-12-31","salarioMensual":1500000}'
```

Respuesta (resumida): tiempo de servicio 2 años y 6 meses, **60 días de salario, $3.000.000**, con la regla aplicada, las líneas del cálculo (primer año y años siguientes con su fórmula) y notas. `tipoContrato` acepta `Indefinido`, `TerminoFijo` u `ObraLabor`; para los dos últimos se envía `fechaFinPactada`. Los errores vuelven como `400` con `ProblemDetails` agrupados por campo.

## Cómo ejecutarla

Requiere el [SDK de .NET 8](https://dotnet.microsoft.com/download/dotnet/8.0).

```bash
cd src/IndemnizacionDespido.Api
dotnet run
```

Abre http://localhost:5131 para usar el formulario.

## Cómo correr los tests

```bash
dotnet test
```

43 pruebas con **xUnit**: reglas de cada tipo de contrato, el límite exacto de 10 SMMLV (un peso arriba y abajo), fracciones de año con redondeo, mínimo de 15 días en obra o labor, justa causa, aviso de transición, validaciones, conteo de días 360 y pruebas de integración de los endpoints con `WebApplicationFactory`.

## Decisiones de diseño

- **Dominio separado de HTTP**: `CalculadoraIndemnizacion` no depende de ASP.NET y se prueba con tests unitarios rápidos; `Program.cs` solo traduce a `200`/`400`/`404`.
- **Año comercial de 360 días**, igual que en la [liquidación de prestaciones](../2026-12-15-liquidacion-prestaciones-api): un año de servicio son 360 días y la fracción se paga en proporción exacta.
- **`decimal` en todo el cálculo** y un solo redondeo al final, para no acumular errores de centavos en fracciones como 20 × 100 / 360.
- **Cada línea explica su fórmula** en la respuesta: la persona ve cuántos días salen del primer año y cuántos de los siguientes.
- **Enum como texto en JSON** (`"TerminoFijo"`), más legible que números, y un valor desconocido devuelve `400`.
- **Salario mínimo en configuración**: cuando salga el decreto de un año nuevo se agrega una entrada en `appsettings.json` sin tocar código.
- **Fuera de alcance**: contratos de aprendizaje, fuero (maternidad, salud, sindical) y la indexación por pago tardío, que dependen de cada caso.

## Retroalimentación

¿Encontraste un error de cálculo o falta un caso? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
