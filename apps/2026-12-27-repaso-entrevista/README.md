# Repaso para entrevistas (Angular)

Practicas preguntas de entrevista en voz alta, marcas qué puntos clave alcanzaste a decir y la app decide qué repasar cada día **para llegar preparado a la fecha de tu entrevista**.

![Plan del día, avance por tema y puntos olvidados](docs/captura.png)

## Qué hace

- **Plan según la fecha**: reparte las preguntas nuevas para verlas todas antes de la víspera y vuelve a mostrar cada una en los tres últimos días.
- **Calificación por puntos clave**: en vez de "fácil" o "difícil", marcas lo que mencionaste de una lista. Con el 75 % o más la pregunta sube de nivel; con menos de la mitad vuelve al final del mismo repaso.
- **Lo que se te escapa**: una lista corta con los puntos que olvidaste la última vez, para leerla antes de entrar.
- **32 preguntas incluidas** de Java, .NET, Angular, React, SQL, HTTP y Git, QA y preguntas personales. Puedes activar solo los temas de la vacante.
- **Preguntas propias**: agrega, edita y borra las tuyas.

## Cómo ejecutarla

Requisitos: Node.js 22.22 o superior.

```bash
cd apps/2026-12-27-repaso-entrevista
npm install
npm start
```

Abre http://localhost:4200.

## Cómo correr los tests

```bash
npm test
```

93 tests con Vitest en jsdom:

- `fechas.spec.ts`, `progreso.spec.ts` y `banco.spec.ts`: fechas, niveles, próximo repaso y calidad de las preguntas.
- `plan.spec.ts`: orden de la cola, cuota diaria y una **simulación** que estudia día por día con entrevistas de 1 a 90 días y comprueba que ninguna pregunta quede sin ver al final.
- `estudio.spec.ts`: guardado, datos dañados, cambio de día y otra pestaña abierta.
- `app.spec.ts`: la app completa con sus rutas, desde el DOM.

## Decisiones de diseño

- **Solo se guardan los intentos.** El nivel, la fecha del próximo repaso y el plan se calculan a partir de ellos con `computed`. Por eso, al cambiar la fecha de la entrevista, todo el plan se ajusta sin migrar datos.
- **Intervalos simples (1, 3, 7, 14 y 30 días).** Un algoritmo como SM-2 necesita muchas repeticiones para ajustarse, y aquí suele haber pocos días.
- **El cierre se reparte por pregunta** entre los tres últimos días, para no juntar todo en la víspera.
- **Repetir el mismo día no sube de nivel dos veces**, porque es memoria inmediata.
- **Reloj inyectable** (`RELOJ`): los tests fijan la fecha y la app detecta el cambio de día si queda abierta.
- **Rutas con carga diferida y `#`**: cada pantalla se descarga al abrirla, y la app se puede publicar como archivos estáticos sin configurar el servidor.
- **Lo guardado se valida al leerlo** de `localStorage`; lo que no se entiende se descarta sin perder el resto.

## Limitaciones conocidas

- La calificación depende de tu honestidad: la app no escucha tu respuesta.
- El avance vive en este navegador; no se sincroniza ni se exporta.
- Los puntos clave resumen una buena respuesta de nivel junior, no son la única correcta.
- Con una entrevista muy cercana, el plan puede pedir muchas preguntas por día. Desactiva los temas que la vacante no pide.

## Retroalimentación

¿Encontraste un error o tienes una mejora? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
