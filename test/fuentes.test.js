import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { clavesCodex } from '../src/cli.js';
import { leerAntigravity, leerClaude, leerCodex, leerFecha } from '../src/fuentes.js';
import { TokensClaude } from '../src/tokens-claude.js';

const ahora = new Date(2026, 11, 31, 9, 0);

test('Mac: busca Codex dentro de la app de ChatGPT, después de las demás carpetas', async (t) => {
  const original = Object.getOwnPropertyDescriptor(process, 'platform');
  t.after(() => Object.defineProperty(process, 'platform', original));
  Object.defineProperty(process, 'platform', { ...original, value: 'darwin' });
  const { PATH_COMPLETO } = await import('../src/cli.js?mac');
  assert.equal(PATH_COMPLETO.split(path.delimiter).at(-1), '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin');
});

test('Windows: ubica la app de Codex en el registro, primero la versión más nueva', () => {
  const clave = (paquete) => `HKEY_CURRENT_USER\\Software\\Packages\\${paquete}`;
  const vieja = clave('OpenAI.Codex_26.999.1.0_x64__2p2nqsd0c76g0');
  const nueva = clave('OpenAI.Codex_26.1218.14179.0_x64__2p2nqsd0c76g0');
  const otroPaquete = clave('OpenAI.CodexPrimaryRuntime.v26_26.1.0.0_x64__3k8sg7r9htsxt');
  const otroEditor = clave('OpenAI.Codex_99.0.0.0_x64__otroeditor');
  const salida = ['', vieja, nueva, otroPaquete, otroEditor, 'Fin de la búsqueda: 4 coincidencias encontradas.', ''];
  assert.deepEqual(clavesCodex(salida.join('\r\n')), [nueva, vieja]);
  assert.deepEqual(clavesCodex(''), []);
});

test('Claude: sesión, semana y semana por modelo', () => {
  const v = leerClaude(
    'Current session: 10% used · resets Dec 31 at 11:40am (America/Buenos_Aires)\nCurrent week (all models): 21% used · resets Jan 5, 2027 at 10pm (America/Buenos_Aires)\nCurrent week (Sonnet only): 0% used\n\n  82%  Start fresh', ahora);
  assert.deepEqual(v.map((x) => [x.nombre, x.usado, x.reinicia]), [
    ['5 horas', 10, new Date(2026, 11, 31, 11, 40).getTime()],
    ['Semana', 21, new Date(2027, 0, 5, 22).getTime()],
    ['Sonnet', 0, null],
  ]);
});

test('fechas: medianoche, cambio de año y hora suelta', () => {
  assert.equal(leerFecha('Jan 2 at 12am', ahora), new Date(2027, 0, 2, 0).getTime());
  assert.equal(leerFecha('8am', ahora), new Date(2027, 0, 1, 8).getTime());
  assert.equal(leerFecha('12:30pm', ahora), new Date(2026, 11, 31, 12, 30).getTime());
  assert.equal(leerFecha('pronto', ahora), null);
  // Parado en un 31, un mes más corto no tiene que correrse al siguiente.
  assert.equal(leerFecha('Feb 3 at 1pm', new Date(2027, 0, 31, 9)), new Date(2027, 1, 3, 13).getTime());
});

test('Codex: ventanas y suma de 7 días', () => {
  const r = leerCodex(
    { rateLimits: { primary: { usedPercent: 3, windowDurationMins: 300, resetsAt: 1798736526 }, secondary: { usedPercent: 24, windowDurationMins: 10080, resetsAt: 1799200234 }, credits: { hasCredits: false, balance: '0' } } },
    { dailyUsageBuckets: [{ startDate: '2026-12-24', tokens: 1 }, { startDate: '2026-12-25', tokens: 10 }, { startDate: '2026-12-31', tokens: 100 }] },
    '2026-12-31');
  assert.deepEqual(r.ventanas.map((v) => v.nombre), ['5 horas', 'Semana']);
  assert.deepEqual(r.tokens, { hoy: 100, semana: 110 });
  assert.equal(r.creditos, null);
});

test('Codex: sin detalle de tokens sigue mostrando límites', () => {
  const r = leerCodex({ rateLimits: { primary: null, secondary: { usedPercent: 1, windowDurationMins: 10080 } } }, undefined);
  assert.equal(r.ventanas.length, 1);
  assert.equal(r.tokens, null);
});

test('Antigravity: convierte lo que queda en lo usado', () => {
  const [v] = leerAntigravity({ command: { data: { groups: [{ name: 'Gemini Models', buckets: [{ window: 'weekly', remaining_fraction: 0.9042864, reset_time: '2027-01-06T18:51:17Z' }] }] } } });
  assert.equal(v.usado, 9.6);
  assert.equal(v.nombre, 'Semana');
});

test('tokens de Claude: sin duplicados, incremental y con líneas a medio escribir', async (t) => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'medidor-'));
  t.after(() => fs.rmSync(raiz, { recursive: true }));
  const archivo = path.join(raiz, 'p', 's.jsonl');
  fs.mkdirSync(path.dirname(archivo));
  const linea = (id, salida, fecha = new Date()) => JSON.stringify({ type: 'assistant', timestamp: fecha.toISOString(), message: { id, usage: { input_tokens: 1, cache_read_input_tokens: 10, output_tokens: salida } } }) + '\n';
  const viejo = new Date(Date.now() - 10 * 86_400_000);
  fs.writeFileSync(archivo, linea('a', 5) + linea('a', 9) + linea('v', 1000, viejo) + 'roto "usage" "assistant"\n');
  const tk = new TokensClaude(raiz);
  assert.deepEqual(await tk.actualizar(), { hoy: 20, semana: 20 });
  const b = linea('b', 1);
  fs.appendFileSync(archivo, b.slice(0, 30));
  assert.equal((await tk.actualizar()).hoy, 20);
  fs.appendFileSync(archivo, b.slice(30));
  assert.equal((await tk.actualizar()).hoy, 32);
});
