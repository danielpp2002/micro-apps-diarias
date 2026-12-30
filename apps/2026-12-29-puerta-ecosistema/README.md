# Puerta del ecosistema

**Extra (recupera el 18 de diciembre)** · .NET 8 · YARP · xUnit

Un solo origen para todas las micro apps: sirve las páginas de React y Angular, hace de proxy hacia las APIs de Java y .NET, y agrega a cada una la barra para moverse entre ellas.

Al compartir origen, las apps no necesitan CORS y el [Centro](../2026-12-29-centro-ecosistema) puede resumir lo que cada una guardó en el navegador.

## Rutas

| Ruta | Qué entrega |
|---|---|
| `/` | El Centro |
| `/apps/{id}/` | Cada app, sea página compilada o API |
| `/ecosistema/catalogo` | Apps disponibles, en JSON |
| `/ecosistema/estado` | Cuáles están encendidas ahora |

## Cómo ejecutarla

Lo normal es encenderla con todo lo demás, desde la raíz del repositorio:

```bash
node ecosistema/iniciar.mjs
```

Sola, sirve lo que ya esté compilado: `dotnet run --project src/PuertaEcosistema`.

## Cómo correr los tests

```bash
dotnet test
```

33 pruebas. `PuertaTests` levanta la puerta delante de una API real en un puerto libre: prefijos, cuerpo, errores, barra, redirecciones y apps apagadas. `CatalogoTests` valida el catálogo y que ninguna carpeta de `apps/` se quede por fuera.

## Decisiones de diseño

- **Un catálogo, no una lista por programa.** La puerta, el Centro y el comando de inicio leen [`catalogo.json`](../../ecosistema/catalogo.json). Un error en ese archivo detiene el arranque con un mensaje claro.
- **La barra se agrega al pasar.** Así las apps no tienen que incluirla ni saber que existe, y usa shadow DOM para no mezclar estilos.
- **Una app apagada no tumba a las demás.** Responde 502 con su nombre y cómo encenderla.
- **Solo para este computador.** Escucha en `localhost` y rechaza peticiones con otro `Host`, porque las apps no tienen autenticación.
