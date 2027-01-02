# Micro apps diarias

Una micro app nueva cada día, construida con las tecnologías que piden las vacantes de desarrollo y QA en Colombia: **Java/Spring Boot, .NET, Angular, React y automatización de pruebas**.

Cada app vive en su propia carpeta dentro de [`apps/`](apps), tiene su README con cómo ejecutarla y sus tests corren en [CI](.github/workflows/ci.yml) en cada cambio.

## Ecosistema

Las apps también funcionan juntas, desde una sola dirección y pasándose datos: la carta se registra en el tablero, el tablero lleva la oferta al comparador y el inicio dice qué toca hoy.

```bash
node ecosistema/iniciar.mjs
```

[Cómo funciona y qué necesitas](ecosistema/README.md)

| App | Stack | Descripción |
|---|---|---|
| [Puerta del ecosistema](apps/2026-12-29-puerta-ecosistema) | .NET 8 · YARP · xUnit | Sirve todas las apps desde un solo origen, con proxy a las APIs de Java y .NET |
| [Centro del ecosistema](apps/2026-12-29-centro-ecosistema) | React 19 · TypeScript · Vitest | Tu día, consultas que combinan dos APIs y catálogo con el estado de cada app |

## Catálogo

| Día | App | Stack | Descripción |
|---|---|---|---|
| 1 | [Validador CO API](apps/2026-12-13-validador-co-api) | Java 17 · Spring Boot · JUnit 5 | Valida NIT con dígito de verificación DIAN, cédula, placas y celulares colombianos |
| 2 | [Simulador de crédito](apps/2026-12-14-simulador-credito) | React 19 · TypeScript · Vite · Vitest | Cuota mensual y tabla de amortización desde la tasa E.A., con abono extra y exportación a CSV |
| 3 | [Liquidación de prestaciones API](apps/2026-12-15-liquidacion-prestaciones-api) | .NET 8 · Minimal API · xUnit | Cesantías, intereses, prima y vacaciones a una fecha de corte, con auxilio de transporte y salario integral |
| 4 | [Tablero de postulaciones](apps/2026-12-16-tablero-postulaciones) | Angular 22 · Signals · CDK · Vitest | Kanban de procesos de selección con drag and drop, aviso de seguimiento a los 10 días y respaldo en JSON |
| 5 | [Pruebas E2E del tablero](apps/2026-12-17-e2e-tablero-postulaciones) | QA · Playwright · TypeScript · axe-core | 37 pruebas end-to-end del tablero con Page Object Model, reloj simulado, drag and drop real, accesibilidad WCAG y celular emulado |
| 6 | [¿Tengo pico y placa? API](apps/2026-12-20-pico-placa-api) | Java 17 · Spring Boot · JUnit 5 · MockMvc | Motor de reglas de pico y placa configurable por ciudad, con franjas, motos y festivos de Colombia calculados |
| 7 | [Comparador de ofertas de empleo](apps/2026-12-20-comparador-ofertas) | React 19 · TypeScript · Vite · Vitest | Compara hasta 4 ofertas (laboral, integral o prestación de servicios) por lo que de verdad dejan al año, con aportes, prestaciones y transporte |
| 8 | [Indemnización por despido API](apps/2026-12-21-indemnizacion-despido-api) | .NET 8 · Minimal API · xUnit | Indemnización por despido sin justa causa para contratos indefinido, fijo y obra o labor, con la regla de 10 SMMLV y el detalle de cada día |
| 9 | [Carta a la medida](apps/2026-12-22-carta-a-la-medida) | Angular 22 · Signals · Formularios reactivos · Vitest | Compara una vacante con tu perfil, muestra qué cumples y qué falta, y redacta una carta que solo afirma lo que puedes respaldar |
| 10 | [Pruebas de API: pico y placa](apps/2026-12-23-pruebas-api-pico-placa) | QA · RestAssured · JUnit 5 · JSON Schema | 80 pruebas de caja negra sobre la API de pico y placa: contrato, casos en CSV, coherencia entre endpoints, errores y tres defectos encontrados y corregidos |
| 11 | [Turnos de soporte API](apps/2026-12-24-turnos-soporte-api) | Java 17 · Spring Boot · JUnit 5 · iCalendar | Reparte guardias de soporte por puntos, con festivos de Colombia, vacaciones, descanso y saldo entre planes, y las exporta a .ics |
| 12 | [Reunión justa](apps/2026-12-25-reunion-justa) | React 19 · TypeScript · Vite · Vitest | Encuentra la hora que menos molesta a un equipo en varios países, rota la carga por semanas, avisa cambios de hora y exporta a .ics |
| 13 | [Extracto claro API](apps/2026-12-26-extracto-claro-api) | .NET 8 · Minimal API · xUnit | Lee el extracto CSV de cualquier formato común y muestra gasto por categoría, cobros que se repiten, posibles duplicados y costos del banco, sin guardar nada |
| 14 | [Repaso para entrevistas](apps/2026-12-27-repaso-entrevista) | Angular 22 · Signals · Router · Vitest | Practica preguntas técnicas en voz alta, marca los puntos clave que dijiste y sigue un plan de repaso que se ajusta a la fecha de tu entrevista |
| 15 | [Pruebas BDD: Carta a la medida](apps/2026-12-28-bdd-carta-a-la-medida) | QA · Cucumber · Selenium · Java 17 · JUnit 6 | 53 pruebas de aceptación escritas en español y ejecutadas en Chrome, con reporte HTML, capturas al fallar y tres defectos encontrados y corregidos |
| 16 | [Pruebas inestables API](apps/2026-12-29-pruebas-inestables-api) | Java 17 · Spring Boot · JPA · JUnit 5 | Guarda los reportes JUnit XML de cada ejecución y distingue pruebas inestables, rotas y cada vez más lentas, con la evidencia de cada una |
| 17 | [Cambio de guardia](apps/2026-12-30-cambio-de-guardia) | React 19 · TypeScript · Vite · Vitest | Muestra con quién cambiar una guardia de soporte sin romper el descanso, mantiene los saldos al día y prepara el plan siguiente con la API de turnos |
| 18 | [Pago de guardias API](apps/2026-12-31-pago-guardias-api) | .NET 8 · Minimal API · xUnit · iCalendar | Lee el calendario de guardias y calcula lo que se le paga a cada persona por disponibilidad y horas extra, con los recargos vigentes en cada fecha |
| 19 | [Bitácora de guardia](apps/2027-01-01-bitacora-guardia) | Angular 22 · Signals · Router · Vitest | Cronometra con un toque lo que atiendes en una guardia y deja listas la nota para quien sigue y las horas para nómina |
| 20 | [Recorrido de las guardias](apps/2027-01-02-e2e-guardias) | QA · Playwright · TypeScript · axe-core | 21 pruebas que encienden las cuatro apps de guardias (Java, React, Angular y .NET) y comprueban que el pago final sea correcto, del plan a la nómina |

## Retroalimentación

¿Viste un error, tienes una mejora o quieres proponer una app? Abre un issue:

- [Dar retroalimentación sobre una app](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml)
- [Proponer una idea de micro app](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=idea.yml)

Los issues con la etiqueta `feedback` se revisan antes de construir la app del día siguiente y se atienden con un commit que los cierra.

## Autor

**Daniel Peña** · Desarrollador .NET / Java / Angular / React y QA · Bogotá, Colombia
