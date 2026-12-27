const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('recAPI', {
  control: (msg) => ipcRenderer.send('rec:control', msg),
  onState: (cb) => ipcRenderer.on('rec:state', (_e, s) => cb(s)),
  listSources: () => ipcRenderer.invoke('screen:list-sources'),
  resizeBar: (open) => ipcRenderer.send('rec:bar-size', Boolean(open)),
  pickRegion: () => ipcRenderer.invoke('rec:pick-region'),
  finishRegion: (rect) => ipcRenderer.send('rec:region-done', rect)
});
