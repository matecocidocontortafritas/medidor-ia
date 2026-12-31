// Muestra en la terminal lo mismo que ve el widget. Uso: npm run datos
import { antigravity, claude, codex } from '../src/fuentes.js';
import { TokensClaude } from '../src/tokens-claude.js';
const medir = async (nombre, f) => {
  const t = Date.now();
  const r = await f().catch((e) => ({ error: e.message }));
  console.log(`${nombre} (${Date.now() - t} ms)`, JSON.stringify(r, (k, v) => (k === 'reinicia' && v ? new Date(v).toLocaleString('es-AR') : v), 1));
};
const t = new TokensClaude();
await Promise.all([medir('Claude', claude), medir('Codex', codex), medir('Antigravity', antigravity), medir('Tokens Claude', () => t.actualizar())]);
await medir('Tokens Claude, segunda lectura', () => t.actualizar());
