const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('clara', {
  call: (action, payload) => ipcRenderer.invoke('clara', action, payload),
  on: callback => { const handler = (_, data) => callback(data); ipcRenderer.on('state', handler); return () => ipcRenderer.removeListener('state', handler); }
});
