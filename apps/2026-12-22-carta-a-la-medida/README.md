# Carta a la medida (Angular)

Pegas el texto de una vacante, la app reconoce qué tecnologías pide, las compara con tu perfil y redacta una carta de presentación que **solo afirma lo que tu perfil respalda**.

![Captura de la app con el ejemplo cargado](docs/captura.png)

## Qué hace

- **Lee la vacante**: reconoce más de 40 tecnologías y habilidades (con sus variantes, como "ReactJS" o "ASP.NET Core"), distingue lo obligatorio de lo deseable, y extrae los años de experiencia y el correo de contacto.
- **Calcula cuánto cumples**: porcentaje de cobertura, con lo obligatorio valiendo el doble que lo deseable, y la lista de lo que te falta.
- **Redacta la carta** en tono formal, cercano o como correo breve, y elige los logros que mejor respaldan esa vacante.
- **Franqueza opcional**: puede reconocer los requisitos obligatorios que te faltan. Está apagada por defecto.
- **Editable**: puedes ajustar el texto a mano, copiarlo o abrirlo en tu programa de correo con destinatario y asunto listos.

El botón **Cargar ejemplo** llena todo con datos ficticios.

## Cómo ejecutarla

Requisitos: Node.js 22 o superior.

```bash
cd apps/2026-12-22-carta-a-la-medida
npm install
npm start
```

Abre http://localhost:4200.

## Cómo correr los tests

```bash
npm test
```

71 tests con Vitest en jsdom:

- `habilidades.spec.ts`: reconocimiento de tecnologías y coherencia del catálogo.
- `vacante.spec.ts`: obligatorio o deseable, años de experiencia y correo.
- `carta.spec.ts`: comparación, elección de logros, redacción y enlace de correo.
- `app.spec.ts`: la app desde el DOM: escribir, cambiar de tono, editar, guardar el perfil, validar y copiar.

## Decisiones de diseño

- **Reglas en vez de IA.** El resultado es predecible, se puede probar, no cuesta nada y ni la vacante ni el perfil salen del navegador.
- **Un solo patrón, del alias más largo al más corto.** Así "SQL Server" no cuenta también como "SQL", y "JavaScript" no cuenta como "Java".
- **El mismo detector lee la vacante y el perfil.** Una tecnología mencionada en un logro también cuenta como habilidad.
- **Los logros se eligen con cobertura voraz.** Cada uno suma solo por los requisitos que los anteriores no cubren, para no repetir tres veces la misma tecnología.
- **La edición manual manda.** Si cambias la carta a mano, el formulario ya no la sobrescribe; un botón permite volver a la generada.
- **Lógica en funciones puras**, separada del componente. El estado se deriva con `computed` a partir de un formulario reactivo tipado.
- **Lo guardado se valida campo por campo** al leerlo de `localStorage`, y la app avisa si el navegador no deja guardar.

## Limitaciones conocidas

- Solo reconoce las habilidades del catálogo (`habilidades.ts`). Lo que no esté allí no afecta el porcentaje.
- No entiende negaciones: "no se requiere inglés" cuenta como si pidiera inglés.
- Los logros se copian tal como los escribes; revisa la carta antes de enviarla.

## Retroalimentación

¿Encontraste un error o tienes una mejora? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
