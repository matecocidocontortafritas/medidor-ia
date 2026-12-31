// Dibuja una barrita por programa instalado, que sube con el uso. Mapa de bits BGRA a 2x.
const COLORES = { claude: [0x57, 0x77, 0xd9], codex: [0x7f, 0xa3, 0x10], antigravity: [0xf4, 0x85, 0x42] };

export function iconoBarras(usos, plantilla) {
  const lado = 36;
  const datos = Buffer.alloc(lado * lado * 4);
  const [ancho, separacion, base, alto] = [7, 4, 31, 26];
  const lista = usos.length ? usos : [{ id: 'claude', uso: 0 }]; // nunca un ícono invisible
  const inicio = Math.round((lado - lista.length * ancho - (lista.length - 1) * separacion) / 2);
  lista.forEach(({ id, uso }, i) => {
    const x0 = inicio + i * (ancho + separacion);
    const lleno = Math.max(3, Math.round((Math.min(100, uso) / 100) * alto));
    const [b, g, r] = plantilla ? [0, 0, 0] : COLORES[id];
    for (let y = 0; y < alto; y++) {
      const alfa = y < lleno ? 255 : 75;
      for (let x = 0; x < ancho; x++) {
        const p = ((base - y) * lado + x0 + x) * 4;
        // createFromBitmap espera el color multiplicado por la transparencia
        datos[p] = (b * alfa) / 255;
        datos[p + 1] = (g * alfa) / 255;
        datos[p + 2] = (r * alfa) / 255;
        datos[p + 3] = alfa;
      }
    }
  });
  return { datos, lado, plantilla };
}
