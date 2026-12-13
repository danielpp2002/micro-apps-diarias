# Parqueadero: cupos por placa

**13 dic 2026 · Java 17 + Spring Boot 3 + JPA/H2**

App para un parqueadero de empresa o conjunto: registra los vehículos por placa, avisa si el SOAT o la revisión técnico-mecánica están vencidos y **asigna los cupos según la prioridad** de cada persona (discapacidad, embarazo o movilidad reducida, jornada completa, carro compartido y antigüedad), con cupos preferenciales y lista de espera.

![Asignación de cupos](docs/asignacion.png)

## ¿Y los datos del RUNT?

La consulta ciudadana del [RUNT](https://www.runt.gov.co) es **gratuita y legal**, pero pide la placa **y el documento del propietario**, tiene captcha y **no muestra el nombre del propietario**. Por eso la app no hace scraping:

1. La persona que pide cupo entrega su documento y **autoriza el tratamiento de sus datos** (Ley 1581 de 2012). Sin esa autorización la app no guarda datos del propietario.
2. En **Consultar placa**, el botón **Verificar en RUNT** abre la consulta oficial. El encargado resuelve el captcha y copia marca, línea, modelo, SOAT y técnico-mecánica. También hay un enlace a **SIMIT** para revisar multas.
3. La app guarda la fecha de verificación y alerta lo vencido o lo que vence en los próximos 30 días.

![Consulta por placa](docs/consulta.png)

## Reglas de prioridad

| Beneficio | Puntos (configurables en `application.properties`) |
|---|---|
| Discapacidad | +100 y acceso a cupos preferenciales |
| Embarazo o movilidad reducida | +60 |
| Jornada completa (se queda todo el día) | +40 |
| Carro compartido | +10 por acompañante, máximo 3 |
| Antigüedad | +2 por año, máximo 5 años |

Cómo se asigna:

1. **No elegibles**: vehículo sin registrar, sin autorización de datos, sin SOAT vigente o con técnico-mecánica vencida (vacía = exenta, como un carro nuevo).
2. **Orden**: puntaje de mayor a menor; si empatan, quien pidió primero.
3. **Cupos preferenciales** solo para personas con discapacidad (Ley 361 de 1997). Si no hay quien los use, quedan libres.
4. **Cupos normales** en orden; motos solo en cupos de moto. Quien no alcanza queda en **lista de espera** numerada.
5. Si una placa aparece dos veces, cuenta la solicitud con más prioridad.

Cada resultado trae los **motivos** del puntaje, para que la decisión se pueda explicar a quien se quedó sin cupo.

## Cómo ejecutarla

Solo necesitas **Java 17 o más nuevo**; Maven se descarga solo con el wrapper.

```bash
# Windows (cmd o PowerShell)
mvnw.cmd spring-boot:run

# macOS / Linux
./mvnw spring-boot:run
```

Cuando aparezca `Started ParqueaderoApplication`, abre http://localhost:8080.

¿No tienes Java? En Windows: `winget install EclipseAdoptium.Temurin.17.JDK` y abre una terminal nueva.

Arranca con datos ficticios (`app.datos-demo=true`). Para conservar los datos entre reinicios, cambia `spring.datasource.url` a `jdbc:h2:file:./data/parqueadero`.

## Endpoints

```http
GET    /api/vehiculos/{placa}      consulta: datos, alertas y enlaces RUNT/SIMIT
PUT    /api/vehiculos/{placa}      registrar o actualizar vehículo
GET    /api/vehiculos
GET    /api/solicitudes            ordenadas por prioridad, con puntaje y motivos
POST   /api/solicitudes            {"placa","solicitanteNombre","solicitanteDocumento","discapacidad","movilidadReducida","jornadaCompleta","ocupantes","antiguedadAnios"}
DELETE /api/solicitudes/{id}
GET    /api/cupos
POST   /api/cupos                  {"codigo":"A-1","tipo":"CARRO","preferencial":false}
POST   /api/cupos/lote             {"carros":10,"motos":5,"preferencialesCarro":2}
DELETE /api/cupos/{codigo}
POST   /api/asignaciones           ejecuta la asignación
GET    /api/asignaciones/ultima
```

## Tests

```bash
mvn test
```

32 tests con JUnit 5, AssertJ y MockMvc: formato de placas, cálculo de puntajes y topes, el algoritmo de asignación (empates, preferenciales, motos, vencimientos, placas repetidas) y el flujo completo por la API con un reloj fijo.

## Decisiones de diseño

- **Algoritmo sin Spring** (`AsignadorCupos`, `CalculadoraPrioridad`): se prueba con tests unitarios rápidos y es fácil de cambiar sin tocar la API.
- **Reloj inyectable** (`Clock`): los vencimientos se prueban con una fecha fija.
- **Puntos en configuración**: cada empresa puede ajustar cuánto pesa cada beneficio sin recompilar.
- **Sin scraping del RUNT**: el captcha existe para impedir consultas automáticas y los datos del propietario son personales; la verificación la hace una persona con la autorización del titular.
