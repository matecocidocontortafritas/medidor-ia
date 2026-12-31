// Cada fuente devuelve { ventanas: [{ nombre, usado, reinicia, duracion }], ... }.
// usado va de 0 a 100; reinicia y duracion están en milisegundos.
import readline from 'node:readline';
import { ejecutar, lanzar, terminar } from './cli.js';

const HORA = 3_600_000;
const SEMANA = 168 * HORA;
const MESES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// «Dec 31 at 11:40am», «Jan 5, 2027 at 10pm» o «11:40am», en la hora local de la máquina.
export function leerFecha(texto, ahora = new Date()) {
  const m = texto.match(/(?:([A-Z][a-z]{2})[a-z]* (\d{1,2})(?:, (\d{4}))?(?: at |, ))?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
  if (!m) return null;
  const [, mes, dia, anio, h, min, ampm] = m;
  const hora = (Number(h) % 12) + (ampm.toLowerCase() === 'pm' ? 12 : 0);
  const f = new Date(ahora);
  f.setHours(hora, Number(min ?? 0), 0, 0);
  if (!mes) {
    if (f < ahora) f.setDate(f.getDate() + 1);
    return f.getTime();
  }
  f.setFullYear(Number(anio ?? ahora.getFullYear()), MESES.indexOf(mes.toLowerCase()), Number(dia));
  // Sin año y muy en el pasado: es del año que viene.
  if (!anio && ahora - f > 30 * 24 * HORA) f.setFullYear(f.getFullYear() + 1);
  return f.getTime();
}

export function leerClaude(texto, ahora = new Date()) {
  const ventanas = [];
  for (const linea of texto.split('\n')) {
    const m = linea.match(/^Current (session|week)(?: \((.+?)\))?: (\d+(?:\.\d+)?)% used(?:.*?resets (.+))?/);
    if (!m) continue;
    const [, tipo, modelo, usado, reinicia] = m;
    const sesion = tipo === 'session';
    ventanas.push({
      nombre: sesion ? '5 horas' : !modelo || modelo === 'all models' ? 'Semana' : modelo.replace(/ only$/, ''),
      usado: Number(usado),
      reinicia: reinicia ? leerFecha(reinicia, ahora) : null,
      duracion: sesion ? 5 * HORA : SEMANA,
    });
  }
  return ventanas;
}

export async function claude() {
  const salida = await ejecutar('claude', [
    '-p', '/usage', '--output-format', 'json', '--no-session-persistence', '--strict-mcp-config',
    '--setting-sources', '', // sin plugins ni hooks: responde más rápido y no dispara nada tuyo
  ]);
  const { result = '' } = JSON.parse(salida);
  const ventanas = leerClaude(result);
  if (!ventanas.length) throw new Error('Claude no informó los límites esta vez');
  return { ventanas };
}

export function leerCodex(limites, uso, hoy = diaLocal()) {
  const r = limites.rateLimits;
  const ventanas = [r.primary, r.secondary].filter(Boolean).map((v) => {
    const duracion = v.windowDurationMins * 60_000;
    return {
      nombre: duracion === SEMANA ? 'Semana' : duracion < 24 * HORA ? `${Math.round(duracion / HORA)} horas` : `${Math.round(duracion / HORA / 24)} días`,
      usado: v.usedPercent,
      reinicia: v.resetsAt ? v.resetsAt * 1000 : null,
      duracion,
    };
  });
  const dias = uso?.dailyUsageBuckets;
  const desde = diaLocal(new Date(`${hoy}T12:00:00`).getTime() - 6 * 24 * HORA);
  const tokens = dias && {
    hoy: dias.find((d) => d.startDate === hoy)?.tokens ?? 0,
    semana: dias.filter((d) => d.startDate >= desde && d.startDate <= hoy).reduce((s, d) => s + d.tokens, 0),
  };
  const creditos = r.credits?.hasCredits ? r.credits.balance : null;
  return { ventanas, tokens: tokens || null, creditos };
}

export function codex(limiteMs = 30_000) {
  return new Promise((ok, mal) => {
    const p = lanzar('codex', ['app-server']);
    const respuestas = {};
    let listo = false;
    const fin = (error) => {
      if (listo) return;
      listo = true;
      clearTimeout(reloj);
      terminar(p);
      if (error) return mal(error);
      try { ok(leerCodex(respuestas[2].result, respuestas[3].result)); } catch (e) { mal(e); }
    };
    const reloj = setTimeout(() => fin(new Error('Codex tardó demasiado en responder')), limiteMs);
    const enviar = (o) => p.stdin.write(JSON.stringify(o) + '\n');
    p.on('error', fin);
    p.on('exit', () => fin(new Error('Codex se cerró sin responder')));
    p.stdin.on('error', () => {});
    p.stderr.resume();
    readline.createInterface({ input: p.stdout }).on('line', (linea) => {
      let m;
      try { m = JSON.parse(linea); } catch { return; }
      if (m.id === 1) {
        if (m.error) return fin(new Error(m.error.message));
        enviar({ method: 'initialized' });
        enviar({ id: 2, method: 'account/rateLimits/read' });
        enviar({ id: 3, method: 'account/usage/read' });
      } else if (m.id === 2 || m.id === 3) {
        // Los límites son imprescindibles; el detalle de tokens, no.
        if (m.id === 2 && m.error) return fin(new Error(m.error.message));
        respuestas[m.id] = m;
        if (respuestas[2] && respuestas[3]) fin();
      }
    });
    enviar({ id: 1, method: 'initialize', params: { clientInfo: { name: 'medidor-ia', title: 'Medidor IA', version: '1.0.0' } } });
  });
}

export function leerAntigravity(datos) {
  const grupos = datos.command?.data?.groups ?? [];
  return grupos.flatMap((g) =>
    g.buckets.map((b) => {
      const semanal = b.window === 'weekly';
      const periodo = semanal ? 'Semana' : '5 horas';
      return {
        nombre: grupos.length > 1 ? `${periodo} ${g.name.replace(/ Models$/i, '')}` : periodo,
        usado: Math.round((1 - b.remaining_fraction) * 1000) / 10,
        reinicia: b.reset_time ? Date.parse(b.reset_time) : null,
        duracion: semanal ? SEMANA : 5 * HORA,
      };
    }),
  );
}

export async function antigravity() {
  const ventanas = leerAntigravity(JSON.parse(await ejecutar('agy', ['usage', '--json'])));
  if (!ventanas.length) throw new Error('Antigravity no informó la cuota esta vez');
  return { ventanas };
}

export function diaLocal(fecha = Date.now()) {
  const f = new Date(fecha);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}
