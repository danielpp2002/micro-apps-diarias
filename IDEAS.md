# Registro de ideas

Lista de micro apps ya construidas e ideas en cola. La tarea diaria lee este archivo para **no repetir** ninguna idea y rotar tecnologías.

## Construidas

| Día | Fecha | Carpeta | Stack | Idea |
|---|---|---|---|---|
| 1 | 2026-12-13 | `2026-12-13-validador-co-api` | Java 17, Spring Boot, JUnit 5 | Validador de NIT (DV DIAN), cédula, placa y celular colombianos |
| 2 | 2026-12-14 | `2026-12-14-simulador-credito` | React 19, TypeScript, Vite, Vitest + Testing Library | Simulador de crédito con tasa E.A., cuota fija o abono constante, abono extra y tabla de amortización en CSV |
| 3 | 2026-12-15 | `2026-12-15-liquidacion-prestaciones-api` | .NET 8 Minimal API, xUnit, WebApplicationFactory | Liquidación de cesantías, intereses, prima y vacaciones con año comercial de 360 días y parámetros legales por año |
| 4 | 2026-12-16 | `2026-12-16-tablero-postulaciones` | Angular 22 (standalone, signals, zoneless), Angular CDK, Vitest | Tablero Kanban de postulaciones de empleo con drag and drop, aviso de seguimiento, estadísticas y respaldo JSON |
| 5 | 2026-12-17 | `2026-12-17-e2e-tablero-postulaciones` | QA: Playwright + TypeScript, axe-core | Suite E2E del tablero de postulaciones con Page Object Model, reloj simulado, drag and drop real, respaldo JSON, accesibilidad WCAG y proyecto móvil |
| 6 | 2026-12-20 | `2026-12-20-pico-placa-api` | Java 17, Spring Boot, JUnit 5, MockMvc | Motor de reglas de pico y placa configurable por ciudad (paridad o día de la semana, franjas, motos) con festivos de Colombia calculados |
| 7 | 2026-12-20 | `2026-12-20-comparador-ofertas` | React 19, TypeScript, Vite, Vitest + Testing Library | Comparador de hasta 4 ofertas de empleo (laboral, integral, prestación de servicios) por ingreso anual real con aportes, prestaciones y costo de transporte |
| 8 | 2026-12-21 | `2026-12-21-indemnizacion-despido-api` | .NET 8 Minimal API, xUnit, WebApplicationFactory | Indemnización por despido sin justa causa (art. 64 CST) para contratos indefinido, fijo y obra o labor, con tope de 10 SMMLV y aviso de régimen de transición |
| 9 | 2026-12-22 | `2026-12-22-carta-a-la-medida` | Angular 22 (signals, zoneless, formularios reactivos), Vitest | Compara el texto de una vacante con tu perfil (obligatorio o deseable, años, correo) y redacta una carta de presentación editable que solo afirma lo que el perfil respalda |
| 10 | 2026-12-23 | `2026-12-23-pruebas-api-pico-placa` | QA: RestAssured 6, JUnit 5, JSON Schema (Java 17) | Pruebas de caja negra de la API de pico y placa: contrato, casos en CSV, coherencia entre endpoints, errores RFC 7807 y registro de defectos encontrados |
| 11 | 2026-12-24 | `2026-12-24-turnos-soporte-api` | Java 17, Spring Boot 4, JUnit 5, MockMvc | Planificador de guardias de soporte por puntos: cobertura con programación dinámica, equilibrio con búsqueda local, saldo entre planes, festivos y exportación iCalendar |
| 12 | 2026-12-25 | `2026-12-25-reunion-justa` | React 19, TypeScript, Vite, Vitest + Testing Library | Horarios para equipos remotos por puntos de molestia, con serie semanal rotativa, aviso de cambios de hora y exportación iCalendar |
| 13 | 2026-12-26 | `2026-12-26-extracto-claro-api` | .NET 8 Minimal API, xUnit, WebApplicationFactory | Análisis de extractos bancarios CSV con detección de formato: categorías con reglas propias, cobros recurrentes, posibles duplicados, 4x1000 y exportación segura para Excel |
| 14 | 2026-12-27 | `2026-12-27-repaso-entrevista` | Angular 22 (signals, zoneless, Router con carga diferida), Vitest | Repaso espaciado de preguntas de entrevista calificado por puntos clave, con plan diario ajustado a la fecha de la entrevista y lista de lo que se olvida |
| 15 | 2026-12-28 | `2026-12-28-bdd-carta-a-la-medida` | QA: Cucumber 8 (Gherkin en español), Selenium 4, JUnit 6 (Java 17) | Pruebas de aceptación BDD de Carta a la medida con Page Object, un navegador por escenario en paralelo, reporte HTML y defectos abiertos escritos como escenarios que deben fallar |
| 16 | 2026-12-29 | `2026-12-29-pruebas-inestables-api` | Java 17, Spring Boot 4, Spring Data JPA, H2, JUnit 5 | Historial de reportes JUnit XML que distingue pruebas inestables, rotas y sospechosas por commit, detecta las que se vuelven lentas y entrega el informe en Markdown |
| 17 | 2026-12-30 | `2026-12-30-cambio-de-guardia` | React 19, TypeScript, Vite, Vitest + Testing Library | Cambios de guardia sobre el plan de la API de turnos: intercambios que respetan descanso y ausencias, ordenados por equilibrio, con saldos, mensaje para el equipo e iCalendar |
| 18 | 2026-12-31 | `2026-12-31-pago-guardias-api` | .NET 8 Minimal API, xUnit, WebApplicationFactory | Pago de guardias desde un `.ics`: disponibilidad por tipo de día y horas extra con recargos nocturno y dominical por vigencia, avisos de topes legales y CSV para nómina |
| 19 | 2027-01-01 | `2027-01-01-bitacora-guardia` | Angular 22 (signals, zoneless, Router con carga diferida), Vitest | Cronómetro de atenciones durante una guardia, con nota de entrega en Markdown, servicios que más interrumpen la noche y archivo de horas para Pago de guardias |
| 20 | 2027-01-02 | `2027-01-02-e2e-guardias` | QA: Playwright + TypeScript, axe-core | Recorrido de las guardias sobre las apps reales de Java, React, Angular y .NET: del plan al pago, con un navegador por persona, reloj simulado y cuentas hechas a mano |

## Extras (no cuentan en la rotación ni en la numeración)

| Fecha | Carpeta | Stack | Idea |
|---|---|---|---|
| 2026-12-29 | `2026-12-29-puerta-ecosistema` | .NET 8, YARP, xUnit | Puerta de entrada única a todas las apps. Recupera el 18 de diciembre |
| 2026-12-29 | `2026-12-29-centro-ecosistema` | React 19, TypeScript, Vite, Vitest | Inicio del ecosistema con pendientes del día y consultas que combinan APIs. Recupera el 19 de diciembre |

## En cola (sugerencias, se pueden cambiar)

- .NET 8 Minimal API: acortador de URLs con estadísticas de clics (xUnit)
- QA: suite Playwright que prueba una app pública de demostración con reporte HTML
- Node + Express: API de propinas y división de cuentas entre amigos (Jest + Supertest)
- QA: pruebas de contrato de API con Postman/Newman sobre una API propia
- Angular + .NET: mini encuesta en tiempo real con SignalR

- QA: pruebas de regresión visual con Playwright (toHaveScreenshot) del simulador de crédito en escritorio y móvil
- Java: API de inventario de equipos de una oficina con préstamos, devoluciones y alertas de mantenimiento (Spring Data JPA + Testcontainers)
- React: calendario de días hábiles de Colombia (festivos, conteo de días hábiles entre fechas para términos legales y entregas)
- .NET: API de cálculo de retención en la fuente por salarios (procedimiento 1, UVT por año) con xUnit
- QA: pruebas de accesibilidad y de componentes del comparador de ofertas con Playwright + axe en móvil
- QA: pruebas de carga con k6 sobre la API de indemnización con umbrales de latencia en CI
- Java: API de recordatorios de vencimientos del vehículo (SOAT, técnico-mecánica, licencia) con avisos escalonados y tareas programadas (Spring Boot + JUnit)
- QA: pruebas de mutación con PIT sobre las APIs de Java del repo, con umbral mínimo en CI y reporte de mutantes sobrevivientes
- Java: simulador de reintentos con espera exponencial y circuit breaker contra un servicio inestable, con métricas (Spring Boot + JUnit)
- QA: suite Playwright de Reunión justa con zona horaria del navegador emulada (timezoneId), descarga del .ics y verificación de días con cambio de hora
- .NET: API que revisa archivos .ics y detecta cruces, reuniones fuera de jornada y horas semanales en reuniones (xUnit)
- Angular: presupuesto por sobres que importe el CSV categorizado de Extracto claro y avise cuando una categoría se acerque a su tope
- QA: pruebas basadas en propiedades (FsCheck) del lector de extractos, con CSV y montos generados al azar
- QA: suite Playwright de Repaso para entrevistas con reloj simulado (page.clock) que estudie varios días seguidos y verifique el plan hasta la entrevista
- Java: API que genera simulacros de entrevista por perfil de vacante, con tiempo por pregunta e historial de puntajes (Spring Boot + JUnit)
- QA: suite Selenium con patrón Screenplay del comparador de ofertas, en Chrome y Firefox
- React: explorador de reportes JUnit XML en el navegador que compare dos ejecuciones y muestre qué se rompió, qué se arregló y qué cambió de duración
- QA: pruebas de integración de la API de pruebas inestables con Testcontainers y PostgreSQL, incluidos envíos simultáneos con el mismo identificador
- QA: suite Playwright de Cambio de guardia con la API simulada (page.route) y con la API real, para detectar cuándo dejan de coincidir
- QA: pruebas basadas en propiedades (FsCheck) de Pago de guardias: partir el periodo en cualquier fecha no cambia las horas ni se pagan dos veces
- Java: API que recibe alertas de monitoreo, agrupa las repetidas y aprende de las falsas alarmas de la Bitácora de guardia para decidir cuáles pueden esperar a la mañana
- QA: pruebas de resiliencia del ecosistema que apagan una API a mitad de un recorrido y comprueban qué ve la persona y que no se pierdan datos
- React: simulador de presupuesto de guardias que compare esquemas de turnos y tarifas usando Turnos de soporte y Pago de guardias

## Reglas de rotación

1. No repetir una idea ni un nombre de carpeta.
2. Rotar el stack: Java → React → .NET → Angular → QA/automatización → repetir.
3. Cada app: README en español, tests automatizados que pasen, decisiones de diseño explicadas.
4. Antes de crear una nueva, revisar los issues con etiqueta `feedback` y atender al menos uno si hay abiertos.
5. Toda app nueva entra al ecosistema: agregarla a `ecosistema/catalogo.json` (los tests de la puerta lo exigen), usar rutas relativas en las páginas de las APIs (`fetch('api/...')`) y comprobarlo con `node ecosistema/iniciar.mjs --solo <id> --verificar`.
6. Preferir ideas que reciban o entreguen datos a otra app del ecosistema. El contrato está en `ecosistema/README.md`.
