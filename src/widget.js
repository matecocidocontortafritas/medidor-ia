const $ = (id) => document.getElementById(id);
const filas = new Map();
let datos;

const crear = (etiqueta, clase, texto) => {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
};

const compacto = (n) => {
  const [v, u] = n >= 1e9 ? [n / 1e9, 'mil M'] : n >= 1e6 ? [n / 1e6, 'M'] : n >= 1e3 ? [n / 1e3, 'k'] : [n, ''];
  return v.toLocaleString('es-AR', { maximumFractionDigits: v < 10 && u ? 1 : 0 }) + (u && ` ${u}`);
};

const falta = (ms) => {
  const min = Math.max(0, Math.round(ms / 60_000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} m` : `${m} min`;
};

const fecha = (t) => new Date(t).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false });

function fila(id, v, ahora) {
  const clave = `${id}/${v.nombre}`;
  let f = filas.get(clave);
  if (!f) {
    f = crear('div', 'fila');
    const barra = crear('div', 'barra');
    barra.append(crear('div', 'lleno'), crear('div', 'ritmo'));
    f.append(crear('span'), barra, crear('span', 'uso'), crear('span', 'reinicia'));
    filas.set(clave, f);
  }
  const [nombre, barra, uso, reinicia] = f.children;
  const [lleno, ritmo] = barra.children;
  const vencida = v.reinicia && v.reinicia <= ahora;
  nombre.textContent = v.nombre;
  nombre.title = v.nombre;
  lleno.style.width = `${Math.min(100, v.usado)}%`;
  uso.textContent = `${Math.round(v.usado)}%`;
  reinicia.textContent = !v.reinicia ? '' : vencida ? 'reiniciado' : falta(v.reinicia - ahora);
  f.classList.toggle('alto', v.usado >= 85 && !vencida);
  ritmo.hidden = !v.reinicia || vencida;
  const pasado = v.reinicia ? Math.min(100, Math.max(0, 100 * (1 - (v.reinicia - ahora) / v.duracion))) : 0;
  ritmo.style.left = `${pasado}%`;
  f.title = v.reinicia ? `Usaste ${Math.round(v.usado)}% y pasó ${Math.round(pasado)}% del período.\nSe reinicia el ${fecha(v.reinicia)}.` : '';
  return f;
}

function dibujar() {
  if (!datos) return;
  const ahora = Date.now();
  const secciones = Object.entries(datos.estado).filter(([, e]) => !e.ausente).map(([id, e]) => {
    const s = crear('section', id);
    const h = crear('header');
    h.append(crear('h2', '', e.nombre));
    if (e.tokens) {
      const t = crear('span', 'tokens', `${compacto(e.tokens.hoy)} hoy · ${compacto(e.tokens.semana)} en 7 días`);
      t.title = 'Tokens, incluidos los que se releen de caché.' + (id === 'claude' ? '\nSolo Claude Code en esta computadora.' : '\nTodo tu uso de Codex; el día de hoy puede llegar con demora.');
      h.append(t);
    }
    s.append(h, ...(e.ventanas ?? []).map((v) => fila(id, v, ahora)));
    if (e.creditos) s.append(crear('p', 'aviso', `Créditos disponibles: ${e.creditos}`));
    if (e.cargando) s.append(crear('p', 'aviso', 'Consultando…'));
    else if (e.error) s.append(crear('p', 'aviso', e.leido ? `Dato de hace ${falta(ahora - e.leido)}. ${e.error}` : e.error));
    return s;
  });
  if (!secciones.length) {
    const s = crear('section');
    s.append(crear('p', '', 'No encontré Claude Code, Codex ni Antigravity CLI. Instalá alguno, iniciá sesión y tocá actualizar.'));
    secciones.push(s);
  }
  $('lista').replaceChildren(...secciones);
  const lecturas = Object.values(datos.estado).map((e) => e.leido).filter(Boolean);
  $('pie').textContent = datos.ocupado ? 'Actualizando…' : lecturas.length ? `Actualizado ${new Date(Math.max(...lecturas)).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })}` : '';
  document.body.classList.toggle('ocupado', datos.ocupado);
  $('fijar').setAttribute('aria-pressed', datos.fijo);
}

if (!navigator.userAgent.includes('Mac')) document.body.classList.add('solido');
document.querySelector('footer').addEventListener('click', (e) => {
  const boton = e.target.closest('button');
  if (boton) medidor.enviar(boton.dataset.accion);
});
document.addEventListener('contextmenu', (e) => { e.preventDefault(); medidor.enviar('menu'); });
new ResizeObserver(() => medidor.enviar('alto', $('panel').offsetHeight)).observe($('panel'));
medidor.alCambiar((d) => { datos = d; dibujar(); });
setInterval(dibujar, 30_000);
medidor.enviar('listo');
