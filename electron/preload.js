// Gives the page a small, safe bridge to the app's save files (see main.js).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('scoreApp', {
  list: () => ipcRenderer.invoke('list'),
  get: (id) => ipcRenderer.invoke('get', id),
  put: (id, obj) => ipcRenderer.invoke('put', id, obj),
  del: (id) => ipcRenderer.invoke('del', id),
  getSetting: (k) => ipcRenderer.invoke('getSetting', k),
  setSetting: (k, v) => ipcRenderer.invoke('setSetting', k, v),
  exportText: (name, text) => ipcRenderer.invoke('exportText', name, text),
  importText: () => ipcRenderer.invoke('importText'),
  reveal: () => ipcRenderer.invoke('reveal'),
  onFlush: (cb) => ipcRenderer.on('flush', () => cb()),
  flushed: () => ipcRenderer.send('flushed')
});
