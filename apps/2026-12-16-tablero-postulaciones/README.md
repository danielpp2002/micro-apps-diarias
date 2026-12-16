# Tablero de postulaciones (Angular)

Tablero Kanban para llevar el control de la búsqueda de empleo: cada vacante a la que te postulas es una tarjeta que arrastras por las etapas **Postulado → Entrevista → Prueba técnica → Oferta → Descartado**.

![Captura del tablero](docs/captura.png)

## Qué hace

- **Formulario reactivo** para registrar empresa, cargo, modalidad (remoto, híbrido, presencial), salario en COP, enlace de la vacante y fecha, con validaciones y mensajes en español.
- **Drag and drop** entre columnas con Angular CDK, y un selector "Mover a" en cada tarjeta para quien usa teclado o pantalla táctil.
- **Aviso de seguimiento**: si una postulación activa lleva 10 días o más sin cambiar de etapa, la tarjeta te recuerda escribirle al reclutador.
- **Resumen**: total, procesos activos, tasa de respuesta (porcentaje que pasó a entrevista, prueba u oferta), ofertas y seguimientos pendientes.
- **Búsqueda** por empresa o cargo (sin importar tildes ni mayúsculas) y filtro por modalidad.
- **Persistencia en `localStorage`** y respaldo: exporta el tablero a JSON e impórtalo en otro navegador. Un archivo inválido no borra nada.

## Cómo ejecutarla

Requisitos: Node.js 22 o superior.

```bash
cd apps/2026-12-16-tablero-postulaciones
npm install
npm start
```

Abre http://localhost:4200.

## Cómo correr los tests

```bash
npm test
```

38 tests con Vitest (el runner por defecto de Angular 22) en jsdom:

- `modelo.spec.ts`: reglas puras (días entre fechas, seguimiento, estadísticas, filtros, validación de datos importados).
- `postulaciones.service.spec.ts`: el servicio con signals, persistencia, recuperación ante datos dañados, exportar e importar.
- `app.spec.ts`: el componente desde el DOM, como lo usaría una persona: validaciones del formulario, agregar, mover con el selector y con drag and drop, filtros, eliminar, recarga de página e importación inválida.

## Decisiones de diseño

- **Angular 22 standalone y zoneless con signals.** El estado vive en un `signal` del servicio y las columnas y el resumen son `computed`, así la vista se recalcula sola sin Zone.js.
- **Lógica de negocio en funciones puras** (`modelo.ts`), separada del servicio y del componente. Se prueba sin TestBed y se puede reutilizar.
- **La fecha de hoy se inyecta** con el token `HOY`, para que los tests de seguimiento no dependan del día en que se corren.
- **El contador de seguimiento usa la fecha del último cambio de etapa**, no la de postulación: lo que importa es cuánto lleva el proceso quieto. Soltar una tarjeta en su misma columna no reinicia el contador.
- **Todo lo que entra de `localStorage` o de un archivo se valida** (`esPostulacion`) antes de usarlo, para que un dato dañado no rompa la app.
- **Accesibilidad**: el drag and drop tiene alternativa con `<select>`, las columnas tienen `aria-label` y los mensajes usan `role="status"`.
- Sin backend a propósito: los datos de una búsqueda de empleo son personales y se quedan en el navegador.

## Retroalimentación

¿Encontraste un error o tienes una mejora? [Abre un issue de retroalimentación](https://github.com/danielpp2002/micro-apps-diarias/issues/new?template=retroalimentacion.yml).
