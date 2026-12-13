'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('masar', {
  call: (method, ...args) => ipcRenderer.invoke('svc:call', { method, args }),
  info: () => ipcRenderer.invoke('app:info'),
  exportFile: (kind, filters) => ipcRenderer.invoke('export:file', { kind, filters }),
  openPath: (p) => ipcRenderer.invoke('shell:openPath', p),
  onDataChanged: (cb) => {
    const fn = (_e, payload) => cb(payload);
    ipcRenderer.on('data:changed', fn);
    return () => ipcRenderer.removeListener('data:changed', fn);
  }
});
