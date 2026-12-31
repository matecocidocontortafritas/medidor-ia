# Medidor IA

Un widget de escritorio para ver de un vistazo **cuánto te queda de Claude, Codex y Antigravity**, sin abrir cada programa. Para Mac y Windows.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/widget-oscuro.png">
  <img src="docs/widget-claro.png" width="312" alt="Widget con el uso de Claude, Codex y Antigravity: una barra por límite, con porcentaje y tiempo hasta el reinicio">
</picture>

<sub>Los números de las capturas son inventados.</sub>

**[⬇ Descargar la última versión](https://github.com/matecocidocontortafritas/medidor-ia/releases/latest)**

## Para qué sirve

Los planes de estas herramientas tienen límites que se reinician cada 5 horas o cada semana. Con el widget podés:

- saber si te alcanza la cuota **antes** de arrancar una tarea larga;
- ver cuánto falta para que se reinicie cada límite;
- darte cuenta de si venís gastando demasiado rápido;
- decidir a cuál de las tres pasarle el próximo trabajo.

**No hace falta tener las tres.** Cada persona ve solo las que tiene instaladas:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/solo-claude-oscuro.png">
  <img src="docs/solo-claude-claro.png" width="312" alt="El mismo widget con Claude solo">
</picture>

## Antes de instalar

El widget les pregunta los datos a los programas **de terminal**, así que necesitás al menos uno instalado y con la sesión iniciada. Con la app de escritorio o la web solas no alcanza, salvo con las que traen Codex adentro, donde el widget lo encuentra solo: la app de ChatGPT en Mac y la app de Codex en Windows.

| Herramienta | Comando | Cómo se instala |
|---|---|---|
| Claude Code | `claude` | [Guía oficial](https://code.claude.com/docs/en/setup) |
| Codex CLI | `codex` | [Guía oficial](https://developers.openai.com/codex/cli) |
| Antigravity CLI | `agy` | [Guía oficial](https://antigravity.google/docs/cli) |

Para comprobarlo, abrí una terminal, escribí el comando y fijate que entre sin pedirte iniciar sesión.

Los límites son los de los planes por suscripción. Si usás Claude con una clave de API, no hay límites para mostrar.

## Instalar en Mac

Para Mac con chip Apple (M1 o posterior). Si tu Mac es Intel, mirá [Ejecutarlo desde el código](#ejecutarlo-desde-el-código).

1. Descargá **`Medidor-IA-Mac.zip`** desde [Releases](https://github.com/matecocidocontortafritas/medidor-ia/releases/latest) y abrilo para descomprimirlo.
2. Arrastrá **Medidor IA** a la carpeta Aplicaciones.
3. Abrilo. La primera vez macOS lo bloquea, porque la app no está firmada con una cuenta de desarrollador de Apple.
4. Andá a **Ajustes del Sistema → Privacidad y seguridad**, bajá hasta el aviso de Medidor IA y tocá **Abrir igualmente**.

El widget aparece arriba a la derecha, y su ícono en la barra de menú.

## Instalar en Windows

> [!WARNING]
> En Windows 11 probamos que el widget abre y muestra los límites de Claude Code y los de Codex, con la app de Codex instalada. Falta probar Antigravity. Si lo usás, contá cómo te fue en [Issues](https://github.com/matecocidocontortafritas/medidor-ia/issues).

Para Windows de 64 bits.

1. Descargá **`Medidor-IA-Windows.zip`** desde [Releases](https://github.com/matecocidocontortafritas/medidor-ia/releases/latest).
2. Clic derecho → **Extraer todo**. No lo abras desde adentro del zip.
3. En la carpeta extraída, abrí **`Medidor IA.exe`**.
4. Si aparece la advertencia de Windows, tocá **Más información → Ejecutar de todas formas**. Sale porque la app no está firmada.

## Cómo se lee

- **Barra de color y porcentaje:** cuánto usaste de ese límite.
- **Rayita vertical:** cuánto del período ya pasó. Si la barra la supera, venís gastando más rápido que el tiempo.
- **Tiempo a la derecha:** cuánto falta para el reinicio.
- **Barra roja:** ya usaste el 85% o más.
- **Tokens:** los de hoy y los de los últimos 7 días. Incluyen los que se releen de caché, por eso los números son grandes.

Dejá el mouse sobre una fila para ver la fecha exacta del reinicio.

## Cómo se usa

- **Moverlo:** arrastralo; recuerda dónde lo dejaste.
- **Actualizar:** se actualiza al abrirlo, cada una hora y cuando la compu sale de reposo. Con la flecha circular lo actualizás en el momento.
- **Dejarlo encima de las otras ventanas:** con la chinche.
- **Ocultarlo:** con la cruz. Vuelve con un clic en el ícono de la barra.
- **Que arranque solo:** clic derecho → **Abrir al iniciar sesión**.
- **Cerrarlo del todo:** clic derecho → **Salir**.

## De dónde salen los datos

| | Límites | Tokens |
|---|---|---|
| Claude | `claude -p "/usage"` | registros locales de Claude Code (solo esa computadora) |
| Codex | `codex app-server` | la misma consulta |
| Antigravity | `agy usage --json` | no los informa |

- **Consultar no gasta tokens.**
- **No lee ni guarda claves.** Les pregunta a los programas, que usan la sesión que ya iniciaste.
- **No manda tus datos a ningún lado.** El widget no se conecta a internet por su cuenta; solo lo hacen los programas oficiales al consultar tu cuota.
- De los registros de Claude Code usa solamente la fecha y la cantidad de tokens de cada mensaje.

No muestra gasto en dinero: son planes de precio fijo. Si tenés créditos cargados en Codex, muestra el saldo.

## Si algo no anda

| Qué pasa | Qué hacer |
|---|---|
| No aparece una de las herramientas | Instalá su versión de terminal y tocá actualizar. |
| Aparece, pero con un error | Abrí ese programa en la terminal y fijate que la sesión siga iniciada. |
| «Claude no informó los límites esta vez» | Tocá actualizar. Si sigue, corré `claude -p "/usage"` en la terminal: si muestra `Estimated cost` en vez de porcentajes, no está usando tu suscripción. Corré `claude auth login`, entrá con la cuenta que tiene el plan y actualizá. |
| «Dato de hace…» | Falló la última consulta y ves el dato anterior. Tocá actualizar. |
| Dejó de funcionar después de actualizar un programa | Pudo cambiar su respuesta. Avisá en [Issues](https://github.com/matecocidocontortafritas/medidor-ia/issues). |

## Desinstalar

Desactivá **Abrir al iniciar sesión**, elegí **Salir** y borrá la app. La posición y las preferencias quedan en `~/Library/Application Support/Medidor IA` (Mac) o `%APPDATA%\Medidor IA` (Windows); podés borrar esa carpeta.

## Ejecutarlo desde el código

Necesitás [Node.js](https://nodejs.org/es/download) 22.12 o posterior.

```bash
git clone https://github.com/matecocidocontortafritas/medidor-ia.git
cd medidor-ia
npm install
npm start
```

| Comando | Qué hace |
|---|---|
| `npm test` | Corre las pruebas |
| `npm run datos` | Muestra en la terminal los datos que lee el widget |
| `npm run mac` | Arma la app para Mac con chip Apple en `dist/` (hay que correrlo en una Mac) |
| `npm run windows` | Arma la app para Windows en `dist/` |

La frecuencia de actualización es `CADA_MS`, en [`src/main.js`](src/main.js).

## Licencia

[MIT](LICENSE). Proyecto independiente, sin relación con Anthropic, OpenAI ni Google. Claude, Codex y Antigravity son marcas de sus dueños.
