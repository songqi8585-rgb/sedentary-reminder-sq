const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  startApp: (data) => ipcRenderer.invoke('start-app', data),
  stopApp: () => ipcRenderer.invoke('stop-app'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  expandWindow: () => ipcRenderer.invoke('expand-window'),
  shrinkWindow: () => ipcRenderer.invoke('shrink-window'),
  onWorkTick: (cb) => ipcRenderer.on('work-tick', (e, s) => cb(s)),
  onWorkWarning: (cb) => ipcRenderer.on('work-warning', (e, s) => cb(s)),
  onRestStart: (cb) => ipcRenderer.on('rest-start', (e, data) => cb(data)),
  onRestTick: (cb) => ipcRenderer.on('rest-tick', (e, s) => cb(s)),
  onAppStopped: (cb) => ipcRenderer.on('app-stopped', () => cb()),
  onModeChange: (cb) => ipcRenderer.on('mode-change', (e, mode) => cb(mode)),
  onWarningStart: (cb) => ipcRenderer.on('warning-start', (e, s) => cb(s)),
  onWarningTick: (cb) => ipcRenderer.on('warning-tick', (e, s) => cb(s))
});
