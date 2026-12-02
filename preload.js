'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gamelog', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  saveSync: (data) => ipcRenderer.sendSync('data:saveSync', data),
  saveFile: (opts) => ipcRenderer.invoke('file:save', opts),
  openJson: () => ipcRenderer.invoke('file:openJson'),
  dataPath: () => ipcRenderer.invoke('app:dataPath'),
  openDataFolder: () => ipcRenderer.invoke('app:openDataFolder'),
  version: () => ipcRenderer.invoke('app:version'),
  minimize: () => ipcRenderer.send('win:minimize'),
  toggleMaximize: () => ipcRenderer.send('win:toggleMaximize'),
  close: () => ipcRenderer.send('win:close'),
  onWindowState: (cb) => ipcRenderer.on('win:state', (_e, s) => cb(s)),
});
