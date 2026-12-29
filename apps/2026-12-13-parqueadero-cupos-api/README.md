# Parqueadero: cupos por placa

**13 dic 2026 · Java 17 + Spring Boot 3 + JPA/H2**

App para un parqueadero de empresa o conjunto: registra los vehículos por placa, avisa si el SOAT o la revisión técnico-mecánica están vencidos y **asigna los cupos según la prioridad** de cada persona (discapacidad, embarazo o movilidad reducida, jornada completa, carro compartido y antigüedad), con cupos preferenciales y lista de espera.

<p>
  <img src="docs/movil-pedir.png" width="260" alt="Pedir cupo desde el celular">
  <img src="docs/movil-verificar.png" width="260" alt="Verificar solicitudes desde el celular">
</p>

Funciona en celular y en escritorio (diseño responsive). Tiene dos modos:

- **Pedir cupo** (para la persona): placa, cédula y nombre; luego un paso guiado para consultar su vehículo en el RUNT con botones para copiar placa y cédula; al final sus beneficios con el puntaje calculado en vivo.
- **Administrar** (para el parqueadero): resumen, solicitudes por verificar, solicitudes, mapa de cupos, asignación y consulta por placa.

![Mapa de cupos en escritorio](docs/escritorio-cupos.png)

## ¿Y los datos del RUNT?

El RUNT **no tiene API pública gratuita**. Su servicio web oficial es solo para entidades con convenio, y la consulta ciudadana (gratis) pide placa y documento del propietario y tiene captcha. La app no se salta ese captcha. Ofrece dos modos:

### Modo gratis: copiar y pegar (por defecto)

1. Desde el celular, la persona escribe placa, cédula y nombre.
2. La app copia placa y cédula y abre la consulta del RUNT. La persona resuelve el captcha, **selecciona todo el resultado, lo copia y lo pega** en la app.
3. `LectorTextoRunt` lee marca, línea, modelo, color, servicio y los vencimientos de SOAT y técnico-mecánica (toma la fecha más lejana de cada sección) y revisa que el texto sea de la misma placa.
4. La solicitud queda **pendiente de verificar**; el encargado la confirma y entra a la asignación. El encargado también puede pegar el texto en **Consultar placa** para llenar el formulario.

<img src="docs/movil-pegar-runt.png" width="260" alt="Pegar el resultado del RUNT">

### Ayudante RUNT: que se llene solo (gratis)

Para no copiar ni pegar nada, instala una sola vez la extensión [Tampermonkey](https://www.tampermonkey.net/) y luego abre `http://localhost:8080/cupoya-runt.user.js` para instalar el ayudante. Funciona en Chrome, Edge y Firefox de PC, y en Firefox para Android.

Con el ayudante, al pulsar **Abrir consulta del RUNT** la app abre la consulta ciudadana con la placa, el tipo y el número de documento ya escritos. **La persona solo resuelve el captcha y pulsa Consultar**; el ayudante toma el resultado, se lo envía a la app y cierra la ventana. El captcha nunca se automatiza.

El ayudante ubica los campos por sus etiquetas ("placa", "documento"...). Si el RUNT cambia su página puede que haya que ajustar `cupoya-runt.user.js`.

### Modo automático: PlacApi (de pago, opcional)

Con una API key de [PlacApi](https://placapi.com) (desde 349 COP por consulta, sin suscripción), la app consulta el RUNT sola con placa + cédula y la solicitud queda **verificada** de inmediato. Un vehículo verificado hace menos de `runt.dias-cache` días no se vuelve a consultar, para ahorrar créditos.

```bash
# Windows
set PLACAPI_API_KEY=tu_api_key
mvnw.cmd spring-boot:run
```

Sin la variable, la app funciona en modo gratis. El RUNT no entrega el nombre del propietario en ningún modo: se le pide a la persona, con su **autorización de tratamiento de datos** (Ley 1581 de 2012).

![Consulta por placa](docs/escritorio-placa.png)

## Reglas de prioridad

| Beneficio | Puntos (configurables en `application.properties`) |
|---|---|
| Discapacidad | +100 y acceso a cupos preferenciales |
| Embarazo o movilidad reducida | +60 |
| Jornada completa (se queda todo el día) | +40 |
| Carro compartido | +10 por acompañante, máximo 3 |
| Antigüedad | +2 por año, máximo 5 años |

Cómo se asigna:

1. **No elegibles**: vehículo sin registrar, sin verificar en el RUNT, sin autorización de datos, sin SOAT vigente o con técnico-mecánica vencida (vacía = exenta, como un carro nuevo).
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
GET    /api/vehiculos/pendientes   solicitudes del celular sin verificar
POST   /api/vehiculos/{placa}/verificar
GET    /api/autoservicio/config    enlaces oficiales, reglas de puntaje y si hay consulta automática
POST   /api/runt/leer-texto        {"placa","texto"}  lee el texto copiado del RUNT (no guarda)
POST   /api/vehiculos/{placa}/consulta-runt  {"documento","tipoDocumento","autorizaTratamientoDatos"}  solo con API key
POST   /api/autoservicio/solicitudes  {"placa","cedula","nombre","autorizaTratamientoDatos","soatVence","tecnomecanicaVence", beneficios...}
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

47 tests con JUnit 5, AssertJ y MockMvc: formato de placas, cálculo de puntajes y topes, el algoritmo de asignación (empates, preferenciales, motos, vencimientos, placas repetidas, pendientes de verificar) el lector del texto del RUNT, el cliente de PlacApi con `MockRestServiceServer` y los flujos completos por la API (administrador, autoservicio manual y automático) con un reloj fijo.

## Decisiones de diseño

- **Algoritmo sin Spring** (`AsignadorCupos`, `CalculadoraPrioridad`): se prueba con tests unitarios rápidos y es fácil de cambiar sin tocar la API.
- **Reloj inyectable** (`Clock`): los vencimientos se prueban con una fecha fija.
- **Puntos en configuración**: cada empresa puede ajustar cuánto pesa cada beneficio sin recompilar.
- **Sin scraping del RUNT**: el captcha existe para impedir consultas automáticas y los datos del propietario son personales; la verificación la hace una persona con la autorización del titular.
