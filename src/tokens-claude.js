// Suma los tokens de los registros locales de Claude Code. Lee solo lo agregado desde la última vez.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { diaLocal } from './fuentes.js';

const DIA = 86_400_000;

export class TokensClaude {
  constructor(raiz = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'projects')) {
    this.raiz = raiz;
    this.leido = new Map(); // archivo -> bytes ya procesados
    this.mensajes = new Map(); // id de mensaje -> { dia, total }
  }

  async actualizar(ahora = Date.now()) {
    const entradas = await fs.promises.readdir(this.raiz, { recursive: true });
    for (const nombre of entradas) {
      if (!nombre.endsWith('.jsonl')) continue;
      const archivo = path.join(this.raiz, nombre);
      const info = await fs.promises.stat(archivo).catch(() => null);
      if (!info?.isFile() || ahora - info.mtimeMs > 7 * DIA) continue;
      let desde = this.leido.get(archivo) ?? 0;
      if (info.size < desde) desde = 0;
      if (info.size > desde) await this.#leer(archivo, desde, info.size);
    }
    const hoy = diaLocal(ahora);
    const corte = diaLocal(new Date(`${hoy}T12:00:00`).getTime() - 6 * DIA);
    const suma = { hoy: 0, semana: 0 };
    for (const [id, m] of this.mensajes) {
      if (m.dia < corte) { this.mensajes.delete(id); continue; }
      suma.semana += m.total;
      if (m.dia === hoy) suma.hoy += m.total;
    }
    return suma;
  }

  async #leer(archivo, desde, hasta) {
    let resto = Buffer.alloc(0);
    let procesado = desde;
    for await (const trozo of fs.createReadStream(archivo, { start: desde, end: hasta - 1, highWaterMark: 1 << 20 })) {
      const datos = resto.length ? Buffer.concat([resto, trozo]) : trozo;
      const corte = datos.lastIndexOf(10) + 1;
      if (corte) {
        for (const linea of datos.toString('utf8', 0, corte).split('\n')) this.#sumar(linea);
        procesado += corte;
      }
      resto = datos.subarray(corte);
    }
    this.leido.set(archivo, procesado); // una línea a medio escribir se relee la próxima vez
  }

  #sumar(linea) {
    if (!linea.includes('"usage"') || !linea.includes('"assistant"')) return;
    let r;
    try { r = JSON.parse(linea); } catch { return; }
    const u = r.message?.usage;
    if (r.type !== 'assistant' || !u || !r.timestamp) return;
    const total = (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    // Una misma respuesta ocupa varias líneas y se copia al bifurcar sesiones: cuenta una sola vez.
    const id = r.message.id ?? r.uuid;
    const previo = this.mensajes.get(id);
    if (!previo || total > previo.total) this.mensajes.set(id, { dia: previo?.dia ?? diaLocal(r.timestamp), total });
  }
}
