import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, ipcMain, Menu, nativeImage, powerMonitor, screen, Tray } from 'electron';
import { antigravity, claude, codex } from './fuentes.js';
import { iconoBarras } from './icono-bandeja.js';
import { TokensClaude } from './tokens-claude.js';

const MAC = process.platform === 'darwin';
const CADA_MS = 60 * 60_000;
const ANCHO = 312;
const aqui = import.meta.dirname;

let ventana;
let bandeja;
let saliendo = false;
let enCurso = null;

const tokensClaude = new TokensClaude();
const estado = {
  claude: { nombre: 'Claude', cargando: true },
  codex: { nombre: 'Codex', cargando: true },
  antigravity: { nombre: 'Antigravity', cargando: true },
};
const fuentes = { claude, codex, antigravity };

const archivoAjustes = () => path.join(app.getPath('userData'), 'ajustes.json');
let ajustes = { fijo: true };

function guardar(cambios) {
  Object.assign(ajustes, cambios);
  fs.writeFileSync(archivoAjustes(), JSON.stringify(ajustes, null, 2));
}

function publicar() {
  if (ventana && !ventana.isDestroyed()) ventana.webContents.send('estado', { estado, fijo: ajustes.fijo, ocupado: !!enCurso });
  const presentes = Object.entries(estado).filter(([, e]) => !e.ausente);
  const usos = presentes.map(([id, e]) => ({ id, uso: e.ventanas ? Math.max(...e.ventanas.map((v) => v.usado)) : 0 }));
  const { datos, lado, plantilla } = iconoBarras(usos, MAC);
  const imagen = nativeImage.createFromBitmap(datos, { width: lado, height: lado, scaleFactor: 2 });
  imagen.setTemplateImage(plantilla);
  bandeja?.setImage(imagen);
  bandeja?.setToolTip(
    presentes.map(([, e]) => `${e.nombre}: ${e.ventanas ? e.ventanas.map((v) => `${v.nombre} ${Math.round(v.usado)}%`).join(', ') : 'sin datos'}`).join('\n') || 'Medidor IA',
  );
}

function actualizar() {
  enCurso ??= (async () => {
    const tareas = Object.entries(fuentes).map(async ([id, leer]) => {
      try {
        // Si falla, se conserva el último dato bueno y se avisa.
        Object.assign(estado[id], { ...(await leer()), leido: Date.now(), error: null, ausente: false });
      } catch (e) {
        estado[id].error = e.message;
        estado[id].ausente = !!e.ausente; // no instalado: no se muestra
      }
      estado[id].cargando = false;
      publicar();
    });
    tareas.push(tokensClaude.actualizar().then((t) => { estado.claude.tokens = t; publicar(); }).catch(() => {}));
    await Promise.all(tareas);
  })().finally(() => { enCurso = null; publicar(); });
  publicar();
  return enCurso;
}

function posicionInicial() {
  const { x, y } = ajustes;
  const visible = Number.isFinite(x) && screen.getAllDisplays().some(({ workArea: a }) =>
    x >= a.x - ANCHO / 2 && x <= a.x + a.width - 60 && y >= a.y && y <= a.y + a.height - 60);
  if (visible) return { x, y };
  const a = screen.getPrimaryDisplay().workArea;
  return { x: a.x + a.width - ANCHO - 20, y: a.y + 20 };
}

function fijar(fijo) {
  guardar({ fijo });
  ventana.setAlwaysOnTop(fijo, 'floating');
  publicar();
}

function alternar() {
  if (ventana.isVisible()) ventana.hide();
  else ventana.show();
}

function menu() {
  return Menu.buildFromTemplate([
    { label: ventana.isVisible() ? 'Ocultar widget' : 'Mostrar widget', click: alternar },
    { label: 'Actualizar ahora', click: actualizar },
    { type: 'separator' },
    { label: 'Siempre visible', type: 'checkbox', checked: ajustes.fijo, click: (i) => fijar(i.checked) },
    {
      label: 'Abrir al iniciar sesión', type: 'checkbox', enabled: app.isPackaged,
      checked: app.getLoginItemSettings().openAtLogin,
      click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }),
    },
    { type: 'separator' },
    { label: 'Salir', click: () => app.quit() },
  ]);
}

function crear() {
  ventana = new BrowserWindow({
    ...posicionInicial(),
    width: ANCHO, height: 330, useContentSize: true,
    frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, show: false, title: 'Medidor IA',
    ...(MAC ? { vibrancy: 'popover', visualEffectState: 'active', backgroundColor: '#00000000' } : {}),
    webPreferences: { preload: path.join(aqui, 'preload.cjs'), sandbox: true, contextIsolation: true },
  });
  ventana.setAlwaysOnTop(ajustes.fijo, 'floating');
  if (MAC) ventana.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
  ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ventana.webContents.on('will-navigate', (e) => e.preventDefault());
  ventana.on('close', (e) => { if (!saliendo) { e.preventDefault(); ventana.hide(); } });
  ventana.on('moved', () => { const [x, y] = ventana.getPosition(); guardar({ x, y }); });
  ventana.loadFile(path.join(aqui, 'widget.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => ventana?.show());
  app.on('activate', () => ventana?.show());
  app.on('before-quit', () => { saliendo = true; });
  app.on('window-all-closed', () => {});

  ipcMain.on('listo', () => { publicar(); });
  ipcMain.on('actualizar', () => actualizar());
  ipcMain.on('fijar', () => fijar(!ajustes.fijo));
  ipcMain.on('ocultar', () => ventana.hide());
  ipcMain.on('menu', () => menu().popup({ window: ventana }));
  ipcMain.on('alto', (_e, alto) => {
    if (!Number.isFinite(alto)) return;
    ventana.setContentSize(ANCHO, Math.min(900, Math.max(80, Math.ceil(alto))));
    if (!ventana.isVisible() && !ventana.yaMostrada) { ventana.yaMostrada = true; ventana.showInactive(); }
  });

  // Sin await en el nivel superior: Electron no llega a «ready» hasta terminar de cargar este módulo.
  app.whenReady().then(() => {
    if (MAC) app.dock.hide();
    try { Object.assign(ajustes, JSON.parse(fs.readFileSync(archivoAjustes(), 'utf8'))); } catch {}
    crear();
    bandeja = new Tray(nativeImage.createEmpty());
    bandeja.on('click', alternar);
    bandeja.on('right-click', () => bandeja.popUpContextMenu(menu()));
    actualizar();
    setInterval(actualizar, CADA_MS);
    powerMonitor.on('resume', () => setTimeout(actualizar, 5000));
  });
}
