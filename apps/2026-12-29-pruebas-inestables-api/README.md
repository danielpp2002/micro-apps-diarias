# Pruebas inestables (API)

**Día 16** · Java 17 · Spring Boot 4.2 · Spring Data JPA · H2 · JUnit 5 · MockMvc

Una prueba que a veces pasa y a veces falla **sin que cambie el código** hace que el equipo deje de creerle a la suite. Esta API guarda los reportes JUnit XML de cada ejecución y dice cuáles pruebas son inestables, cuáles están rotas de verdad y cuáles se volvieron lentas, siempre con la evidencia.

![Informe con una prueba inestable, una rota, una sospechosa y una más lenta](docs/informe.png)

## Cómo decide

| Diagnóstico | Cuándo |
|---|---|
| **Inestable** | Pasó y falló con el mismo commit, o solo pasó al reintentar (`flakyFailure` de Surefire) |
| **Sospechosa** | Falló y se recuperó 2 veces o más, pero siempre con cambios de código de por medio |
| **Rota** | Falla en su resultado más reciente y no hay evidencia de inestabilidad. Indica desde qué commit |
| **Más lenta** | La mediana de sus 5 últimas duraciones subió al menos 50 % y 100 ms frente a las anteriores |

Una prueba que falló una vez y se arregló no aparece: ese es el ciclo normal de trabajo.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/proyectos/{proyecto}/ejecuciones` | Registra una ejecución (`multipart/form-data`) |
| GET | `/api/proyectos/{proyecto}/informe?rama=main&ventana=30` | Informe en JSON de las últimas ejecuciones (máximo 100) |
| GET | `/api/proyectos/{proyecto}/informe.md` | El mismo informe en Markdown |
| GET | `/api/proyectos` | Proyectos y ramas registrados |

Campos del registro: `archivos` (uno o varios `.xml` o `.zip`) y `commit` son obligatorios; `rama` (por defecto `main`), `identificador` y `fecha` son opcionales. Con `identificador`, enviar dos veces la misma ejecución devuelve 409.

Los errores usan `application/problem+json` (RFC 9457) con mensajes en español.

## Cómo ejecutarla

Necesitas JDK 17 o superior y Maven. Para verla con datos inventados:

```bash
cd apps/2026-12-29-pruebas-inestables-api
mvn spring-boot:run -Dspring-boot.run.profiles=demo
```

Abre http://localhost:8080. Sin el perfil `demo`, el historial se guarda en la carpeta `datos/`.

Para registrar tus pruebas, por ejemplo las de esta misma app:

```bash
mvn test
cd target/surefire-reports && zip -q ../reportes.zip *.xml && cd ../..
curl http://localhost:8080/api/proyectos/mi-app/ejecuciones \
  -F commit=$(git rev-parse HEAD) -F archivos=@target/reportes.zip
curl http://localhost:8080/api/proyectos/mi-app/informe.md
```

Desde GitHub Actions, el informe se puede agregar al resumen con `>> "$GITHUB_STEP_SUMMARY"`. Usa `if: always()` en ese paso, porque las ejecuciones que fallan son las que más interesan, y `identificador=${{ github.run_id }}-${{ github.run_attempt }}`.

## Cómo correr los tests

```bash
mvn test
```

69 pruebas:

- `AnalizadorTest`: historiales escritos como texto (`PFPP` con commits `abbc`) y el diagnóstico esperado, ejecuciones caídas y pruebas retiradas.
- `DetectorLentitudTest`: aumentos sostenidos, picos aislados, pruebas que ya variaban y suites que se frenan completas.
- `LectorJUnitTest` y `LectorArchivosTest`: formatos de reporte, duraciones, XXE, bomba zip y archivos inválidos.
- `HistorialControllerTest` (MockMvc y H2 en memoria): registro, orden, ramas, duplicados y errores.
- `InformeMarkdownTest` y `DatosDemoTest`: nombres hostiles en la tabla y un ejemplo de cada diagnóstico.

## Decisiones de diseño

- **Evidencia antes que porcentaje.** Una tasa de fallos no distingue una prueba inestable de una que estuvo rota tres días. Comparar resultados del mismo commit sí.
- **Las ejecuciones caídas no acusan a nadie.** Si fallan al menos 5 pruebas y la mitad de la suite, lo más probable es que se haya caído la base de datos o la red. Se muestran, pero no cuentan como evidencia de inestabilidad.
- **Lentitud con medianas y ajuste del entorno.** Un pico aislado no marca una prueba. Con 10 pruebas comparables o más, se descuenta lo que se haya frenado toda la suite, por ejemplo por un servidor de CI más lento.
- **Análisis separado de Spring y JPA.** `Analizador` recibe ejecuciones y devuelve el informe, así que sus reglas se prueban sin levantar nada.
- **Los reportes son datos de terceros.** Se rechazan los DOCTYPE, se limita lo que ocupa un `.zip` descomprimido y los nombres se escapan en la página y en el Markdown.

## Límites

- No tiene autenticación: está pensada para una red interna o para uso local.
- Si una prueba aparece repetida en la misma ejecución, cuenta como fallida si alguna copia falló. Sin una marca explícita no se puede saber si era un reintento o la misma prueba en otro navegador.
- Usa siempre el SHA completo o siempre el corto: `898a98b` y su versión de 40 caracteres se tratan como commits distintos.

## Retroalimentación

¿Tu herramienta genera un reporte que no se lee bien o el diagnóstico no te convence? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
