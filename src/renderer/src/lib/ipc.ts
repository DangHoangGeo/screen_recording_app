// Typed wrapper around window.electronAPI
// Import from here instead of accessing window.electronAPI directly.

export const captureAPI = {
  getSources: () => window.electronAPI.capture.getSources(),
  getAudioSources: () => window.electronAPI.capture.getAudioSources()
}

export const recordingAPI = {
  saveTmp: (buffer: ArrayBuffer) => window.electronAPI.recording.saveTmp(buffer),
  getTmpPath: () => window.electronAPI.recording.getTmpPath(),
  initChunkStream: () => window.electronAPI.recording.initChunkStream(),
  appendChunk: (buffer: ArrayBuffer) => window.electronAPI.recording.appendChunk(buffer),
  finalizeChunkStream: () => window.electronAPI.recording.finalizeChunkStream()
}

export const exportAPI = {
  process: (
    tmpPath: string,
    opts: { quality: string; fps: number; trimStartMs?: number; trimEndMs?: number }
  ) =>
    window.electronAPI.export.process(tmpPath, opts),
  onProgress: (cb: (pct: number) => void) =>
    window.electronAPI.export.onProgress(cb),
  save: (sourcePath: string) => window.electronAPI.export.save(sourcePath),
  openFile: (filePath: string) => window.electronAPI.export.openFile(filePath),
  showInFinder: (filePath: string) => window.electronAPI.export.showInFinder(filePath)
}

export const systemAPI = {
  checkPermissions: () => window.electronAPI.system.checkPermissions(),
  requestCameraPermission: () => window.electronAPI.system.requestCameraPermission(),
  requestMicPermission: () => window.electronAPI.system.requestMicPermission(),
  getVersion: () => window.electronAPI.system.getVersion(),
  openScreenPrivacy: () => window.electronAPI.system.openScreenPrivacy()
}

export const trayAPI = {
  setRecording: (isRecording: boolean) => window.electronAPI.tray.setRecording(isRecording),
  onToggleRecording: (cb: () => void) => window.electronAPI.tray.onToggleRecording(cb)
}
