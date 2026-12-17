# Micro apps diarias

Una micro app nueva cada día, construida con las tecnologías que piden las vacantes de desarrollo y QA en Colombia: **Java/Spring Boot, .NET, Angular, React y automatización de pruebas**.

Cada app vive en su propia carpeta dentro de [`apps/`](apps), tiene su README con cómo ejecutarla y sus tests corren en [CI](.github/workflows/ci.yml) en cada cambio.

## Catálogo

| Día | App | Stack | Descripción |
|---|---|---|---|
| 1 | [Validador CO API](apps/2026-12-13-validador-co-api) | Java 17 · Spring Boot · JUnit 5 | Valida NIT con dígito de verificación DIAN, cédula, placas y celulares colombianos |
| 2 | [Simulador de crédito](apps/2026-12-14-simulador-credito) | React 19 · TypeScript · Vite · Vitest | Cuota mensual y tabla de amortización desde la tasa E.A., con abono extra y exportación a CSV |
| 3 | [Liquidación de prestaciones API](apps/2026-12-15-liquidacion-prestaciones-api) | .NET 8 · Minimal API · xUnit | Cesantías, intereses, prima y vacaciones a una fecha de corte, con auxilio de transporte y salario integral |
| 4 | [Tablero de postulaciones](apps/2026-12-16-tablero-postulaciones) | Angular 22 · Signals · CDK · Vitest | Kanban de procesos de selección con drag and drop, aviso de seguimiento a los 10 días y respaldo en JSON |
| 5 | [Pruebas E2E del tablero](apps/2026-12-17-e2e-tablero-postulaciones) | QA · Playwright · TypeScript · axe-core | 37 pruebas end-to-end del tablero con Page Object Model, reloj simulado, drag and drop real, accesibilidad WCAG y celular emulado |

## Apps extra (por pedido)

| App | Stack | Descripción |
|---|---|---|
| [Cupos de parqueadero por placa](apps/2026-12-13-parqueadero-cupos-api) | Java 17 · Spring Boot · JPA/H2 · JUnit 5 | Registra vehículos verificados en el RUNT y asigna cupos por prioridad con lista de espera |

## Retroalimentación

¿Viste un error, tienes una mejora o quieres proponer una app? Abre un issue:

- [Dar retroalimentación sobre una app](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml)
- [Proponer una idea de micro app](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=idea.yml)

Los issues con la etiqueta `feedback` se revisan antes de construir la app del día siguiente y se atienden con un commit que los cierra.

## Autor

**Daniel Peña** · Desarrollador .NET / Java / Angular / React y QA · Bogotá, Colombia
