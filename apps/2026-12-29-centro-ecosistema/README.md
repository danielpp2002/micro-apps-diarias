# Centro del ecosistema

**Extra (recupera el 19 de diciembre)** · React 19 · TypeScript · Vite · Vitest

Página de inicio de las micro apps: qué toca hacer hoy en tu búsqueda de empleo, dos consultas que combinan APIs y el catálogo con lo que está encendido.

![Centro](docs/captura.png)

## Qué hace

- **Tu día.** Avisa de seguimientos pendientes, de la entrevista que viene y de las ofertas por comparar, con el enlace para hacerlo.
- **¿Puedo sacar el carro?** Valida la placa con Validador CO y consulta la restricción en la API de pico y placa.
- **¿Cuánto recibo si termina mi contrato?** Suma lo que calculan la API de prestaciones y la de indemnización.
- **Todas las apps**, agrupadas, con aviso si alguna está apagada.

## Cómo ejecutarlo

Desde la raíz del repositorio:

```bash
node ecosistema/iniciar.mjs
```

Para desarrollar, deja eso encendido y corre `npm install` y `npm run dev` en esta carpeta.

## Cómo correr los tests

```bash
npm test
```

21 pruebas de las reglas de "Tu día" y de las consultas, incluidas APIs apagadas y respuestas con error.

## Decisiones de diseño

- **Solo lectura.** El Centro lee lo que guardan las demás apps, pero nunca lo escribe. Si un dato está dañado, lo ignora.
- **Un total incompleto se nota.** Si falla una de las dos APIs del cierre de contrato, muestra lo demás como "Subtotal" y explica qué faltó.
- **Las reglas se quedan en cada API.** Aquí no se repite ninguna fórmula laboral ni de tránsito.
