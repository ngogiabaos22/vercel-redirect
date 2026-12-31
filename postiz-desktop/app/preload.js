const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  settings: () => ipcRenderer.invoke('settings'),
  save: (values) => ipcRenderer.invoke('save', values),
  open: (url) => ipcRenderer.invoke('open', url),
  openLogs: () => ipcRenderer.invoke('open-logs'),
  retry: () => ipcRenderer.invoke('retry'),
  quit: () => ipcRenderer.invoke('quit'),
  onStatus: (listener) => ipcRenderer.on('status', (_, status) => listener(status)),
});
