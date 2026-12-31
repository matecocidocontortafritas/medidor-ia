// Ubica y ejecuta las CLIs. Una app abierta desde Finder no hereda el PATH de la terminal.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WIN = process.platform === 'win32';
const casa = os.homedir();
const env = process.env;

const CARPETAS = WIN
  ? [
      path.join(casa, '.local', 'bin'),
      env.APPDATA && path.join(env.APPDATA, 'npm'),
      env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'agy', 'bin'),
      env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'),
    ]
  : [
      path.join(casa, '.local', 'bin'),
      '/opt/homebrew/bin',
      '/usr/local/bin',
      path.join(casa, '.npm-global', 'bin'),
      '/usr/bin',
      '/bin',
      // La app de ChatGPT para Mac trae Codex adentro. Va última: si está instalado aparte, se usa ese.
      ...(process.platform === 'darwin' ? ['/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin'] : []),
    ];

export const PATH_COMPLETO = [
  ...new Set([...(env.PATH ?? '').split(path.delimiter), ...CARPETAS].filter(Boolean)),
].join(path.delimiter);

export function buscar(nombre) {
  const extensiones = WIN ? ['.exe', '.cmd'] : [''];
  for (const carpeta of PATH_COMPLETO.split(path.delimiter)) {
    for (const ext of extensiones) {
      const ruta = path.join(carpeta, nombre + ext);
      try {
        fs.accessSync(ruta, fs.constants.X_OK);
        if (fs.statSync(ruta).isFile()) return ruta;
      } catch {}
    }
  }
  return null;
}

export function lanzar(nombre, args) {
  const ruta = buscar(nombre);
  if (!ruta) throw Object.assign(new Error(`No encontré «${nombre}» en esta computadora`), { ausente: true });
  // En Windows los .cmd solo corren a través de la consola. Los argumentos son siempre fijos.
  const porConsola = WIN && ruta.endsWith('.cmd');
  const citar = (a) => `"${a}"`;
  return spawn(porConsola ? citar(ruta) : ruta, porConsola ? args.map(citar) : args, {
    cwd: os.tmpdir(),
    env: { ...env, PATH: PATH_COMPLETO },
    shell: porConsola,
    windowsHide: true,
  });
}

export function terminar(p) {
  if (p.exitCode !== null || p.signalCode !== null) return;
  if (WIN) spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }).on('error', () => {});
  else p.kill();
}

export function ejecutar(nombre, args, limiteMs = 45_000) {
  return new Promise((ok, mal) => {
    const p = lanzar(nombre, args);
    let salida = '';
    let errores = '';
    const reloj = setTimeout(() => {
      terminar(p);
      mal(new Error(`«${nombre}» tardó demasiado en responder`));
    }, limiteMs);
    p.stdout.setEncoding('utf8').on('data', (d) => (salida += d));
    p.stderr.setEncoding('utf8').on('data', (d) => (errores += d));
    p.stdin.on('error', () => {});
    p.stdin.end();
    p.on('error', (e) => { clearTimeout(reloj); mal(e); });
    p.on('close', (codigo) => {
      clearTimeout(reloj);
      if (codigo === 0) ok(salida);
      else mal(new Error(errores.trim().split('\n').pop() || `«${nombre}» terminó con error ${codigo}`));
    });
  });
}
