# Pruebas BDD: Carta a la medida (Cucumber + Selenium)

**Día 15** · QA · Java 17 · Cucumber 8 · Selenium 4 · JUnit 6

Pruebas de aceptación **escritas en español** para [Carta a la medida](../2026-12-22-carta-a-la-medida), la app que compara una vacante con tu perfil y redacta una carta de presentación. Los escenarios se leen sin saber programar y se ejecutan en un Chrome real.

```gherkin
Esquema del escenario: En tono <tono>, la carta nunca afirma lo que no sé
  Cuando pego la vacante "Java y Kubernetes"
  Y elijo el tono "<tono>"
  Entonces la carta empieza por "<saludo>"
  Y la carta dice "Java"
  Y la carta no dice "Kubernetes"
```

![Reporte de Cucumber con un escenario abierto](docs/reporte.png)

## Qué cubre

| Característica | Escenarios | Qué valida |
|---|---|---|
| [Leer la vacante](src/test/resources/caracteristicas/1_leer_vacante.feature) | 17 | Obligatorio o deseable, nombres parecidos (Java y JavaScript) y años de experiencia |
| [Saber cuánto cumplo](src/test/resources/caracteristicas/2_cuanto_cumplo.feature) | 10 | Cálculo de la cobertura, logros que respaldan habilidades y aviso de experiencia |
| [Redactar la carta](src/test/resources/caracteristicas/3_redactar_carta.feature) | 8 | Texto completo, tonos, contacto y que nunca prometa lo que falta |
| [Editar y enviar](src/test/resources/caracteristicas/4_editar_y_enviar.feature) | 6 | Edición manual, portapapeles permitido y bloqueado, y enlace de correo con símbolos |
| [Mi perfil](src/test/resources/caracteristicas/5_mi_perfil.feature) | 12 | Guardado, validaciones, datos dañados, uso con teclado y pantalla de celular |

**53 pruebas.** Además, todos los escenarios fallan si aparece un error en la consola del navegador.

### Defectos encontrados

La suite encontró tres defectos que las 71 pruebas propias de la app no veían. El más serio: una vacante que pide "1,5 años de experiencia" se leía como si pidiera 5. **Los tres ya están corregidos**, y sus escenarios quedaron como pruebas de regresión. Los pasos y la causa de cada uno están en [HALLAZGOS.md](HALLAZGOS.md).

### ¿Las pruebas de verdad detectan errores?

Para comprobarlo se dañó la app a propósito, un cambio a la vez, y se corrió la suite contra cada versión:

| Cambio en la app | Pruebas que fallan |
|---|---|
| Lo deseable pesa igual que lo obligatorio | 6 |
| Los logros no cuentan como respaldo | 4 |
| Se ignora la sección "Deseables:" | 3 |
| "SQL Server" se busca después de "SQL" | 3 |
| El formulario pisa la carta editada a mano | 3 |
| El correo pierde el formato de los saltos de línea | 2 |
| La carta reconoce también los faltantes deseables | 1 |
| El perfil no se guarda | 1 |
| Dice "Carta copiada" cuando el navegador lo impidió | 1 |
| La página se sale del ancho del celular | 1 |

Detectó los diez.

## Cómo ejecutarla

Necesitas JDK 17 o superior, Maven, Node.js 22, Google Chrome y el repositorio completo, porque la suite compila y sirve la app vecina. Selenium consigue el driver de Chrome por su cuenta.

```bash
cd apps/2026-12-28-bdd-carta-a-la-medida
mvn test
```

Otras formas de correrla:

```bash
mvn test -Dvisible=true                                                     # ver el navegador
mvn test -Dtest=CaracteristicasTest "-Dcucumber.filter.tags=@humo"          # revisión rápida
mvn test -Dapp.url=http://localhost:4200                                    # contra una app que ya está arriba
```

El reporte queda en `target/cucumber/reporte.html`, con una captura de pantalla en cada escenario que falle. En GitHub Actions se descarga desde los artefactos de la ejecución.

En un contenedor, `CHROME_BINARIO` y `CHROME_ARGUMENTOS` (por ejemplo `--no-sandbox`) permiten ajustar Chrome sin tocar el código.

## Cómo está organizada

- `caracteristicas/`: los escenarios en Gherkin.
- `pasos/`: conecta cada frase con la página. No sabe nada del HTML.
- `pagina/PaginaCarta`: Page Object, la única clase que conoce el HTML.
- `soporte/`: abre Chrome, y compila y sirve la app.

## Decisiones de diseño

- **Frases del negocio, no de la pantalla.** Los escenarios dicen "pego la vacante" y no "escribo en el textarea". Si cambia el diseño, cambia el Page Object y no los escenarios.
- **Los elementos se buscan por su etiqueta visible.** Si alguien rompe la relación entre un campo y su etiqueta, la prueba falla, y ese también es un problema de accesibilidad.
- **Un navegador nuevo por escenario.** El perfil se guarda en `localStorage`, así que compartir navegador haría que un escenario dependa de otro. A cambio se corren tres a la vez.
- **Sin pausas fijas.** Cada acción espera a que la app termine de pintar y cada verificación se reintenta hasta 3 segundos. Lo primero evita que un "la carta no dice..." pase solo porque la pantalla aún no cambia.
- **Los defectos se escriben como deberían funcionar.** Un defecto abierto lleva la etiqueta `@defecto-conocido`; `DefectosConocidosTest` corre esos escenarios y exige que fallen por una verificación incumplida. Cuando alguien corrige uno, la prueba avisa que hay que quitarle la etiqueta.
- **La app siempre se recompila.** Probar una compilación vieja daría resultados que no corresponden al código.

## Limitaciones conocidas

- Solo se prueba en Chrome.
- El celular se emula: cambia el tamaño de la pantalla, no el motor del navegador.
- El enlace de correo se revisa por su contenido; no se abre un programa de correo.

## Retroalimentación

¿Falta un caso o encontraste otro defecto? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
