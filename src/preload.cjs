const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('medidor', {
  alCambiar: (f) => ipcRenderer.on('estado', (_e, datos) => f(datos)),
  enviar: (accion, valor) => {
    if (['listo', 'actualizar', 'fijar', 'ocultar', 'menu', 'alto'].includes(accion)) ipcRenderer.send(accion, valor);
  },
});
