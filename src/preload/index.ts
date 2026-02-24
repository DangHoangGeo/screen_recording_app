import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Typed API surface exposed to the renderer via window.electronAPI
const api = {
  capture: {
    getSources: () => ipcRenderer.invoke('capture:getSources'),
    getAudioSources: () => ipcRenderer.invoke('capture:getAudioSources')
  },

  recording: {
    saveTmp: (buffer: ArrayBuffer) => ipcRenderer.invoke('recording:saveTmp', buffer),
    getTmpPath: () => ipcRenderer.invoke('recording:getTmpPath'),
    initChunkStream: () => ipcRenderer.invoke('recording:initChunkStream') as Promise<string>,
    appendChunk: (buffer: ArrayBuffer) => ipcRenderer.invoke('recording:appendChunk', buffer),
    finalizeChunkStream: () =>
      ipcRenderer.invoke('recording:finalizeChunkStream') as Promise<string>
  },

  export: {
    process: (
      tmpPath: string,
      opts: { quality: string; fps: number; trimStartMs?: number; trimEndMs?: number }
    ) =>
      ipcRenderer.invoke('export:process', tmpPath, opts),
    onProgress: (cb: (pct: number) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, pct: number) => cb(pct)
      ipcRenderer.on('export:progress', listener)
      return () => ipcRenderer.removeListener('export:progress', listener)
    },
    save: (sourcePath: string) => ipcRenderer.invoke('export:save', sourcePath),
    openFile: (filePath: string) => ipcRenderer.invoke('export:openFile', filePath),
    showInFinder: (filePath: string) => ipcRenderer.invoke('export:showInFinder', filePath)
  },

  system: {
    checkPermissions: () => ipcRenderer.invoke('system:checkPermissions'),
    requestCameraPermission: () => ipcRenderer.invoke('system:requestCameraPermission'),
    requestMicPermission: () => ipcRenderer.invoke('system:requestMicPermission'),
    getVersion: () => ipcRenderer.invoke('system:getVersion'),
    openScreenPrivacy: () => ipcRenderer.invoke('system:openScreenPrivacy')
  },

  tray: {
    setRecording: (isRecording: boolean) => ipcRenderer.invoke('tray:setRecording', isRecording),
    onToggleRecording: (cb: () => void) => {
      const listener = () => cb()
      ipcRenderer.on('tray:toggleRecording', listener)
      return () => ipcRenderer.removeListener('tray:toggleRecording', listener)
    }
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('electronAPI', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (for non-sandboxed dev)
  window.electron = electronAPI
  // @ts-ignore
  window.electronAPI = api
}
