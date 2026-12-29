# Hallazgos

Defectos encontrados al probar [Carta a la medida](../2026-12-22-carta-a-la-medida) desde el navegador. Los tres están corregidos y cada uno tiene un escenario que falla si vuelve a aparecer.

| ID | Resumen | Severidad | Estado |
|---|---|---|---|
| H-01 | "1,5 años de experiencia" se lee como 5 años | Alta | Corregido (2026-12-29) |
| H-02 | La carta incluye años de experiencia inválidos | Media | Corregido (2026-12-29) |
| H-03 | "Cargar ejemplo" borra datos de un perfil sin nombre | Media | Corregido (2026-12-29) |

## H-01: "1,5 años de experiencia" se lee como 5 años

**Pasos:** pegar `Java con 1,5 años de experiencia` en el texto de la vacante.

- **Esperado:** "Pide 1,5 años de experiencia."
- **Obtenido:** "Pide 5 años de experiencia."
- **Impacto:** alto, porque el dato parece correcto. Alguien con 2 años ve "Tienes menos de lo pedido" y puede descartar una vacante que sí cumple.
- **Causa:** el patrón de `vacante.ts` solo acepta números enteros, y permite que haya una coma o un punto justo antes.
- **Corrección:** El patrón ahora lee un decimal con coma o punto. Regresión en `1_leer_vacante.feature`.

## H-02: la carta incluye años de experiencia inválidos

**Pasos:** escribir `-3` en "Años de experiencia".

- **Esperado:** la carta omite la experiencia mientras el campo tenga un error.
- **Obtenido:** el campo se marca en rojo al salir de él, pero la carta dice "Tengo -36 meses de experiencia".
- **Causa:** la carta se arma con el valor del formulario sin mirar si es válido.
- **Corrección:** La carta y el aviso de experiencia ignoran los años fuera de 0 a 60. Regresión en `3_redactar_carta.feature`.

## H-03: "Cargar ejemplo" borra datos de un perfil sin nombre

**Pasos:** en un perfil vacío, escribir solo el teléfono y pulsar "Cargar ejemplo".

- **Esperado:** conservar lo escrito. La app ya lo hace si el perfil tiene nombre, habilidades o logros.
- **Obtenido:** el teléfono se reemplaza por el del ejemplo y se guarda así en el navegador.
- **Causa:** `cargarEjemplo` solo revisa esos tres campos para decidir si hay un perfil.
- **Corrección:** El ejemplo solo llena el perfil si todos sus campos están vacíos. Regresión en `5_mi_perfil.feature`.
