# Validador CO API

**Día 1 · 13 dic 2026 · Java 17 + Spring Boot 3**

API REST que valida datos colombianos que aparecen en casi cualquier formulario de registro, facturación o logística:

| Dato | Qué hace |
|---|---|
| **NIT** | Calcula y verifica el dígito de verificación con el algoritmo módulo 11 de la DIAN. Acepta `900.123.456-8`, `900123456-8` o `900123456`. |
| **Cédula** | Revisa formato (6 a 10 dígitos, sin cero inicial) y la devuelve con puntos de miles. |
| **Placa** | Reconoce carro (`ABC123`), moto (`ABC12D`) y remolque (`R12345`) y devuelve el último dígito (útil para pico y placa). |
| **Celular** | Normaliza `+57 300 123 4567`, `573001234567` o `(300) 123-4567` y genera el enlace de WhatsApp. |

Incluye una página web mínima en `/` para probarla desde el navegador.

## Cómo ejecutarla

```bash
mvn spring-boot:run
# abre http://localhost:8080
```

## Endpoints

```http
GET  /api/validar/nit/{valor}
GET  /api/validar/cedula/{valor}
GET  /api/validar/placa/{valor}
GET  /api/validar/celular/{valor}
POST /api/validar/lote        {"nit": "899999068-1", "celular": "3001234567"}
```

Ejemplo de respuesta:

```json
{
  "tipo": "nit",
  "entrada": "899999068-1",
  "valido": true,
  "mensaje": "NIT válido",
  "detalles": { "numero": "899999068", "digitoVerificacion": 1, "formateado": "899.999.068-1" }
}
```

## Tests

```bash
mvn test
```

35 tests con JUnit 5, AssertJ y MockMvc: pruebas parametrizadas del algoritmo DV con NIT reales (Ecopetrol, DIAN, Bancolombia, Davivienda), casos límite de cada validador y pruebas de integración de los endpoints.

## Decisiones de diseño

- **Respuesta uniforme** (`ResultadoValidacion`): el frontend siempre recibe la misma forma, sea válido o no, y puede mostrar `mensaje` directamente.
- **HTTP 200 también para datos inválidos**: un dato mal escrito no es un error del servidor ni de la petición; es un resultado de negocio.
- **Lógica en el servicio, sin dependencias de Spring**: se prueba con tests unitarios rápidos y se reutiliza fuera de la API.

## ¿Ideas o errores?

Abre un [issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml) indicando esta app.
