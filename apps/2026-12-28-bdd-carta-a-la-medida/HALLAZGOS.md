# Hallazgos

Defectos encontrados al probar [Carta a la medida](../2026-12-22-carta-a-la-medida) desde el navegador. El comportamiento correcto de cada uno está escrito como escenario en [`6_defectos.feature`](src/test/resources/caracteristicas/6_defectos.feature).

| ID | Resumen | Severidad | Estado |
|---|---|---|---|
| H-01 | "1,5 años de experiencia" se lee como 5 años | Alta | Abierto |
| H-02 | La carta incluye años de experiencia inválidos | Media | Abierto |
| H-03 | "Cargar ejemplo" borra datos de un perfil sin nombre | Media | Abierto |

## H-01: "1,5 años de experiencia" se lee como 5 años

**Pasos:** pegar `Java con 1,5 años de experiencia` en el texto de la vacante.

- **Esperado:** "Pide 1,5 años de experiencia."
- **Actual:** "Pide 5 años de experiencia."
- **Impacto:** alto, porque el dato parece correcto. Alguien con 2 años ve "Tienes menos de lo pedido" y puede descartar una vacante que sí cumple.
- **Causa probable:** el patrón de `vacante.ts` solo acepta números enteros, y permite que haya una coma o un punto justo antes.

## H-02: la carta incluye años de experiencia inválidos

**Pasos:** escribir `-3` en "Años de experiencia".

- **Esperado:** la carta omite la experiencia mientras el campo tenga un error.
- **Actual:** el campo se marca en rojo al salir de él, pero la carta dice "Tengo -36 meses de experiencia".
- **Causa probable:** la carta se arma con el valor del formulario sin mirar si es válido.

## H-03: "Cargar ejemplo" borra datos de un perfil sin nombre

**Pasos:** en un perfil vacío, escribir solo el teléfono y pulsar "Cargar ejemplo".

- **Esperado:** conservar lo escrito. La app ya lo hace si el perfil tiene nombre, habilidades o logros.
- **Actual:** el teléfono se reemplaza por el del ejemplo y se guarda así en el navegador.
- **Causa probable:** `cargarEjemplo` solo revisa esos tres campos para decidir si hay un perfil.
