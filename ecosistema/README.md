# Ecosistema

Todas las apps del repositorio funcionando juntas en http://localhost:5100, con un solo comando:

```bash
node ecosistema/iniciar.mjs
```

La primera vez compila todo y tarda unos minutos. Después solo recompila lo que cambió. `Ctrl+C` lo apaga.

![Centro del ecosistema](../apps/2026-12-29-centro-ecosistema/docs/captura.png)

## Qué necesitas

| Programa | Para |
|---|---|
| Node.js 22 | El comando de inicio y las apps de React y Angular |
| SDK de .NET 8 o superior | La puerta (indispensable) y las APIs de .NET |
| JDK 17 o superior y Maven | Las APIs de Java |

Si no tienes Java o Maven, se omiten esas APIs y lo demás funciona igual.

| Opción | Qué hace |
|---|---|
| `--solo carta,tablero` | Enciende solo esas apps, más la puerta y el centro |
| `--compilar` | Compila y termina |
| `--verificar` | Enciende todo, comprueba que funcione en conjunto y termina (lo usa el CI) |

## Cómo se conectan

```
navegador ── puerta (.NET, YARP) :5100
               ├── /                 centro (React)
               ├── /apps/tablero/    páginas compiladas de React y Angular
               └── /apps/validador/  proxy a cada API de Java y .NET en su puerto local
```

El recorrido de una búsqueda de empleo:

1. **Carta a la medida** redacta la carta y la registra en el **Tablero**.
2. En el **Tablero**, cada tarjeta ofrece el siguiente paso: escribir la carta, repasar preguntas o comparar la oferta.
3. **Comparador de ofertas** recibe empresa, salario y días presenciales.
4. El **Centro** lee lo guardado y dice qué toca hoy: seguimientos, entrevista, ofertas por decidir.

Además, el Centro combina APIs: *¿Puedo sacar el carro?* usa Validador CO y pico y placa, y *¿Cuánto recibo si termina mi contrato?* suma prestaciones e indemnización.

**Cambio de guardia** le pide el plan a la API de Turnos de soporte, permite intercambiar guardias y le devuelve los saldos para el plan siguiente. El `.ics` que exporta cualquiera de las dos lo recibe **Pago de guardias**, que calcula cuánto se le paga a cada persona.

**Bitácora de guardia** cronometra lo que atiende cada uno durante su turno y entrega un archivo con las horas, que **Pago de guardias** suma como horas extra. Es un archivo y no un enlace porque cada persona lleva la suya en su propio celular.

El [recorrido de las guardias](../apps/2027-01-02-e2e-guardias) prueba esas cuatro apps juntas, del plan al pago.

Las pruebas también se conectan. Con el ecosistema encendido, esto corre las pruebas de una app de Java y guarda el resultado en **Pruebas inestables**:

```bash
node ecosistema/enviar-pruebas.mjs pico-placa
```

### Datos que recibe cada app en su dirección

| App | Parámetros |
|---|---|
| `tablero` | `empresa`, `cargo`, `modalidad` (`remoto`, `hibrido`, `presencial`), `salario`, `enlace` |
| `carta` | `empresa`, `cargo` |
| `comparador` | `nombre`, `salario`, `dias` (0 a 7) |

## Reglas para que siga funcionando

- Cada app sigue abriendo sola, sin el ecosistema. Los enlaces a otras apps solo aparecen detrás de la puerta.
- Cada app es la única que escribe sus datos. Para enviarle algo a otra, se usa su dirección.
- Las páginas de las APIs llaman rutas relativas (`fetch('api/...')`), porque viven bajo `/apps/{id}/`.
- Todo escucha solo en este computador: las apps no tienen autenticación.

## Agregar una app

Suma una línea a [`catalogo.json`](catalogo.json). Los tests de la puerta fallan si una carpeta de `apps/` no está ahí.

| Campo | Valores |
|---|---|
| `id` | Minúsculas y guiones. Es su ruta: `/apps/{id}/` |
| `tipo` | `web`, `api` o `pruebas` |
| `grupo` | `empleo`, `dinero`, `diario` o `calidad` |
| `compilacion` | `vite`, `angular`, `maven`, `dotnet` o `ninguna` (para `pruebas`) |
| `puerto` | Solo para `api`: uno que no use otra app |

Los datos guardados pertenecen a cada dirección: lo que tengas en el tablero abierto en `localhost:4200` no aparece en `localhost:5100`. Pásalo con *Exportar respaldo* e *Importar respaldo*.
